/** Matéria na primeira linha, um assunto por linha abaixo e linha em branco entre as matérias. */
export const lerTextoEdital = (texto: string): { nome: string; topicos: string[] }[] =>
  texto
    .split(/\r?\n\s*\n/)
    .map(bloco => bloco.split('\n').map(linha => linha.trim()).filter(Boolean))
    .filter(linhas => linhas.length > 0)
    .map(([nome, ...topicos]) => ({ nome: nome.replace(/:$/, ''), topicos }));
