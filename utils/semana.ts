import { addDaysISO } from './dateUtils';
import { DIAS, compararMetas, type DiaSemana, type MetaDiaria, type ModalidadeMeta } from './metasDiarias';
import type { AtividadeCiclo } from './motorCiclo';

export interface DiaDaSemana {
    iso: string;
    dia: DiaSemana;
    feitas: number;
    faltam: number;
    /** Minutos registrados em estudos, do plano ou não. */
    estudado: number;
    /** Minutos das atividades do dia, feitas e por fazer. */
    planejado: number;
}

/** Sete dias a partir de `segunda`: o que foi feito, o que falta e o tempo de cada dia. */
export function resumirSemana(
    metas: MetaDiaria[],
    proximas: AtividadeCiclo[],
    sessoes: { data_estudo: string; tempo_estudado?: number | null }[],
    segunda: string
): DiaDaSemana[] {
    return DIAS.map((dia, i) => {
        const iso = addDaysISO(segunda, i);
        const feitas = metas.filter(m => m.status === 'concluida' && (m.data_conclusao ?? m.data_planejada) === iso);
        const pendentes = metas.filter(m => m.status === 'pendente' && m.data_planejada === iso);
        const doCiclo = proximas.filter(a => a.data === iso);
        const estudado = sessoes.reduce((total, s) => total + (s.data_estudo.slice(0, 10) === iso ? (s.tempo_estudado ?? 0) / 60 : 0), 0);
        const planejado = [...feitas, ...pendentes, ...doCiclo].reduce((total, a) => total + a.minutos, 0);
        return { iso, dia, feitas: feitas.length, faltam: pendentes.length + doCiclo.length, estudado: Math.round(estudado), planejado };
    });
}

export interface ItemSemana {
    id: string;
    titulo: string;
    materia: string;
    modalidade: ModalidadeMeta;
    minutos: number;
    feita: boolean;
    /** Um dos dois existe: meta já gravada ou atividade que o ciclo ainda vai pôr na fila. */
    meta?: MetaDiaria;
    atividade?: AtividadeCiclo;
}

export interface DiaDoPlano {
    iso: string;
    dia: DiaSemana;
    itens: ItemSemana[];
    minutos: number;
}

export const itemDaMeta = (meta: MetaDiaria): ItemSemana => ({
    id: meta.id, titulo: meta.titulo, materia: meta.disciplina_nome, modalidade: meta.modalidade,
    minutos: meta.minutos, feita: meta.status === 'concluida', meta,
});

/** O que aparece em cada dia da semana que começa em `segunda`: feitas primeiro, depois as marcadas e as do ciclo. */
export function montarSemana(metas: MetaDiaria[], proximas: AtividadeCiclo[], segunda: string): DiaDoPlano[] {
    const ordenadas = [...metas].sort(compararMetas);
    return DIAS.map((dia, i) => {
        const iso = addDaysISO(segunda, i);
        const itens = [
            ...ordenadas.filter(m => m.status === 'concluida' && (m.data_conclusao ?? m.data_planejada) === iso).map(itemDaMeta),
            ...ordenadas.filter(m => m.status === 'pendente' && m.data_planejada === iso).map(itemDaMeta),
            ...proximas.filter(a => a.data === iso).map(a => ({
                id: `ciclo-${a.topicoId}`, titulo: a.titulo, materia: a.disciplinaNome, modalidade: a.modalidade,
                minutos: a.minutos, feita: false, atividade: a,
            })),
        ];
        return { iso, dia, itens, minutos: itens.reduce((total, item) => total + item.minutos, 0) };
    });
}
