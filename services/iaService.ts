import { supabase } from './supabaseClient';

type Parte = { text: string } | { inlineData: { mimeType: string; data: string } };

interface PedidoIA {
    model: 'gemini-2.5-flash' | 'gemini-2.5-flash-lite';
    contents: string | { parts: Parte[] };
    config?: { responseMimeType?: string; responseSchema?: object };
}

/** Chama o Gemini pela função "ia" do Supabase. A chave fica só no servidor. Os erros já vêm com texto para o usuário. */
export const gerarConteudo = async (pedido: PedidoIA): Promise<{ text: string }> => {
    const { data, error } = await supabase.functions.invoke('ia', { body: pedido });
    if (error) {
        const corpo = await (error as any).context?.json?.().catch(() => null);
        throw new Error(corpo?.error ?? 'Não foi possível falar com a IA. Verifique sua conexão e tente de novo.');
    }
    return data;
};
