import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import Stripe from 'https://esm.sh/stripe@14.0.0?target=deno'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || '', {
    apiVersion: '2023-10-16',
    httpClient: Stripe.createFetchHttpClient(),
})

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

// O preço é escolhido aqui, nunca pelo navegador: senão daria para pagar o Pro e receber o Premium.
const PRECOS: Record<string, string> = {
    pro_monthly: 'STRIPE_PRICE_PRO_MONTHLY',
    pro_yearly: 'STRIPE_PRICE_PRO_YEARLY',
    premium_monthly: 'STRIPE_PRICE_PREMIUM_MONTHLY',
    premium_yearly: 'STRIPE_PRICE_PREMIUM_YEARLY',
}

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
    // Handle CORS preflight requests
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders })
    }

    try {
        const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
        const { data: { user }, error: userError } = await supabase.auth.getUser(token)
        if (userError || !user) {
            throw new Error('Unauthorized')
        }
        const userId = user.id

        const { planType, billingPeriod } = await req.json()
        const chave = `${planType}_${billingPeriod}`
        if (!Object.hasOwn(PRECOS, chave)) {
            throw new Error('Invalid plan')
        }
        const priceId = Deno.env.get(PRECOS[chave])
        if (!priceId) {
            throw new Error(`Secret ${PRECOS[chave]} is not set`)
        }

        // Criar sessão de checkout do Stripe
        const session = await stripe.checkout.sessions.create({
            mode: 'subscription',
            payment_method_types: ['card'],
            line_items: [
                {
                    price: priceId,
                    quantity: 1,
                },
            ],
            success_url: `${req.headers.get('origin')}/dashboard?success=true&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${req.headers.get('origin')}/pagamento?canceled=true`,
            client_reference_id: userId,
            metadata: {
                user_id: userId,
                plan_type: planType,
                billing_period: billingPeriod,
            },
            subscription_data: {
                // Trial de 3 dias apenas para o plano Pro (evita abuso de IA no Premium)
                ...(planType === 'pro' ? { trial_period_days: 3 } : {}),
                metadata: {
                    user_id: userId,
                    plan_type: planType,
                },
            },
            allow_promotion_codes: true,
        })

        return new Response(
            JSON.stringify({ url: session.url }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 200,
            }
        )
    } catch (error) {
        console.error('Error creating checkout session:', error)
        console.error('Error details:', {
            message: error.message,
            type: error.type,
            code: error.code,
        })
        return new Response(
            JSON.stringify({
                error: error.message,
                details: error.type || 'Unknown error type'
            }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400,
            }
        )
    }
})
