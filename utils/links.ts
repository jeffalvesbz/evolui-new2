/** Completa com https:// quando falta. null se não for um endereço http(s) válido. */
export const normalizarLink = (texto: string): string | null => {
    const limpo = texto.trim();
    if (!limpo || /\s/.test(limpo)) return null;
    try {
        const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(limpo) ? limpo : `https://${limpo}`);
        return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null;
    } catch {
        return null;
    }
};
