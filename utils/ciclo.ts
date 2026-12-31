/** Etapa do ciclo durante a edição. */
export interface EtapaEditada {
    id: string;
    disciplinaId: string;
    minutos: number;
}

/**
 * Índice da próxima etapa depois de editar o ciclo. A pessoa continua de onde estava,
 * mesmo que a etapa tenha mudado de lugar; se ela saiu, vale a primeira seguinte que ficou.
 */
export function posicaoAposEdicao(antes: { id: string }[], posicao: number, depois: { id: string }[]): number {
    for (let i = 0; i < antes.length; i++) {
        const id = antes[(posicao + i) % antes.length].id;
        const indice = depois.findIndex(e => e.id === id);
        if (indice >= 0) return indice;
    }
    return 0;
}
