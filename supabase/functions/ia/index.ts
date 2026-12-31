import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Única porta para o Gemini: a chave fica aqui e nunca vai para o navegador.
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

const MODELOS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite']
const MAX_CORPO = 15_000_000 // uma foto de redação em base64
const LIMITE_PADRAO = 200 // chamadas por pessoa por dia

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const responder = (status: number, corpo: Record<string, unknown>) =>
    new Response(JSON.stringify(corpo), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders })
    }

    try {
        const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
        const { data: { user }, error: userError } = await supabase.auth.getUser(token)
        if (userError || !user) {
            return responder(401, { error: 'Entre na sua conta para usar a IA.' })
        }

        const chave = Deno.env.get('GEMINI_API_KEY')
        if (!chave) {
            console.error('Secret GEMINI_API_KEY não configurado')
            return responder(503, { error: 'A IA está indisponível no momento.' })
        }

        const texto = await req.text()
        if (texto.length > MAX_CORPO) {
            return responder(413, { error: 'O conteúdo enviado é grande demais para a IA.' })
        }
        let pedido
        try {
            pedido = JSON.parse(texto)
        } catch {
            return responder(400, { error: 'Pedido inválido.' })
        }
        const { model, contents, config } = pedido ?? {}
        const parts = typeof contents === 'string' ? [{ text: contents }] : contents?.parts
        if (!MODELOS.includes(model) || !Array.isArray(parts) || parts.length === 0) {
            return responder(400, { error: 'Pedido inválido.' })
        }

        // Sem conseguir contar, não gasta
        const limite = Number(Deno.env.get('LIMITE_IA_POR_DIA')) || LIMITE_PADRAO
        const { data: liberado, error: usoError } = await supabase.rpc('registrar_uso_ia', {
            p_user_id: user.id,
            p_limite: limite,
        })
        if (usoError) {
            console.error('Erro ao registrar o uso da IA:', usoError)
            return responder(503, { error: 'A IA está indisponível no momento.' })
        }
        if (!liberado) {
            return responder(429, { error: 'Você chegou ao limite de uso da IA por hoje. Ele volta à meia-noite.' })
        }

        const resposta = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
                body: JSON.stringify({
                    contents: [{ role: 'user', parts }],
                    // Só o que o app usa: nada de ferramentas pagas à parte
                    generationConfig: {
                        responseMimeType: config?.responseMimeType,
                        responseSchema: config?.responseSchema,
                    },
                }),
            }
        )
        if (!resposta.ok) {
            console.error('Erro do Gemini:', resposta.status, await resposta.text())
            return resposta.status === 429
                ? responder(429, { error: 'A IA está sobrecarregada. Tente de novo em alguns minutos.' })
                : responder(502, { error: 'A IA não respondeu. Tente de novo.' })
        }

        const dados = await resposta.json()
        const partes: { text?: string; thought?: boolean }[] = dados.candidates?.[0]?.content?.parts ?? []
        return responder(200, { text: partes.filter((p) => !p.thought).map((p) => p.text ?? '').join('') })
    } catch (error) {
        console.error('Erro na função ia:', error)
        return responder(500, { error: 'A IA não respondeu. Tente de novo.' })
    }
})
