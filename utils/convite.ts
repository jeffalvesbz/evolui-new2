// Sem 0/O, 1/I/L: o aluno pode ter que digitar o código lido de uma foto.
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const TAMANHO_CODIGO = 8;

export const gerarCodigo = (): string => {
    let codigo = '';
    while (codigo.length < TAMANHO_CODIGO) {
        const [n] = crypto.getRandomValues(new Uint8Array(1));
        // Descarta a sobra para todas as letras terem a mesma chance
        if (n < 256 - (256 % ALFABETO.length)) codigo += ALFABETO[n % ALFABETO.length];
    }
    return codigo;
};

/** "abcd-efgh " → "ABCDEFGH" */
export const limparCodigo = (texto: string): string => texto.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** "ABCDEFGH" → "ABCD-EFGH" */
export const formatarCodigo = (codigo: string): string => codigo.replace(/^(.{4})(.+)$/, '$1-$2');
