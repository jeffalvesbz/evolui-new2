-- ============================================
-- MIGRATION: Protege os dados de assinatura
-- Descrição: as policies de profiles deixam cada pessoa editar o próprio perfil
--            inteiro, inclusive o plano pago. Este trigger impede que o app
--            (papéis anon e authenticated) altere esses campos. Quem libera o
--            plano é só o webhook do Stripe (service_role) ou o painel do Supabase.
-- ============================================

-- SECURITY INVOKER de propósito: current_user precisa ser o papel de quem chamou.
CREATE OR REPLACE FUNCTION public.protege_assinatura()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    -- Valores de quem nunca assinou. Colunas que não existirem são ignoradas.
    sem_assinatura CONSTANT JSONB := '{
        "plan_type": "free",
        "trial_ends_at": null,
        "subscription_ends_at": null,
        "subscription_status": "inactive",
        "stripe_customer_id": null,
        "stripe_subscription_id": null
    }';
    campo TEXT;
BEGIN
    IF current_user NOT IN ('anon', 'authenticated') THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        RETURN jsonb_populate_record(NEW, sem_assinatura);
    END IF;

    FOR campo IN SELECT jsonb_object_keys(sem_assinatura) LOOP
        IF to_jsonb(NEW) -> campo IS DISTINCT FROM to_jsonb(OLD) -> campo THEN
            RAISE EXCEPTION 'Sem permissão para alterar %', campo USING ERRCODE = '42501';
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protege_assinatura ON public.profiles;
CREATE TRIGGER protege_assinatura
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protege_assinatura();

-- Só o webhook escreve nestas tabelas; o service_role não depende de policies.
-- Cada pessoa continua podendo ler as próprias linhas.
DROP POLICY IF EXISTS "Users can insert own subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can update own subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can insert own payment history" ON public.payment_history;

-- Depois de aplicar, confira quem tem plano pago sem assinatura no Stripe:
--   SELECT user_id, name, plan_type, subscription_ends_at, trial_ends_at
--   FROM public.profiles WHERE plan_type <> 'free' AND stripe_subscription_id IS NULL;
