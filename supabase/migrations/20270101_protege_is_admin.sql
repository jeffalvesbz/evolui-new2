-- ============================================
-- MIGRATION: Protege a permissão de administrador
-- Descrição: as policies de profiles deixam cada pessoa editar o próprio perfil
--            inteiro, inclusive is_admin. Este trigger impede que o app
--            (papéis anon e authenticated) conceda ou retire essa permissão.
--            O painel do Supabase e o service_role continuam podendo.
-- ============================================

-- SECURITY INVOKER de propósito: current_user precisa ser o papel de quem chamou.
CREATE OR REPLACE FUNCTION public.protege_is_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF current_user NOT IN ('anon', 'authenticated') THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        NEW.is_admin := FALSE;
    ELSIF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
        RAISE EXCEPTION 'Sem permissão para alterar is_admin' USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protege_is_admin ON public.profiles;
CREATE TRIGGER protege_is_admin
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protege_is_admin();

-- Depois de aplicar, confira se só há administradores conhecidos:
--   SELECT user_id, name FROM public.profiles WHERE is_admin;
