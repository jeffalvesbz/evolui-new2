import { addDaysISO } from './dateUtils';
import { DIAS, getSegundaISO, type DiaSemana, type MetaDiaria } from './metasDiarias';
import type { AtividadeCiclo } from './motorCiclo';

export interface DiaDaSemana {
    iso: string;
    dia: DiaSemana;
    feitas: number;
    faltam: number;
    /** Estudado nos dias que já passaram, previsto de hoje em diante. */
    minutos: number;
}

/** De segunda a domingo: o que foi feito e o que falta em cada dia. */
export function resumirSemana(
    metas: MetaDiaria[],
    proximas: AtividadeCiclo[],
    sessoes: { data_estudo: string; tempo_estudado?: number | null }[],
    hoje: string
): DiaDaSemana[] {
    const segunda = getSegundaISO(hoje);
    return DIAS.map((dia, i) => {
        const iso = addDaysISO(segunda, i);
        const feitas = metas.filter(m => m.status === 'concluida' && (m.data_conclusao ?? m.data_planejada) === iso);
        const pendentes = metas.filter(m => m.status === 'pendente' && m.data_planejada === iso);
        const doCiclo = proximas.filter(a => a.data === iso);
        const estudado = sessoes.reduce((total, s) => total + (s.data_estudo.slice(0, 10) === iso ? (s.tempo_estudado ?? 0) / 60 : 0), 0);
        const previsto = [...feitas, ...pendentes, ...doCiclo].reduce((total, a) => total + a.minutos, 0);
        return { iso, dia, feitas: feitas.length, faltam: pendentes.length + doCiclo.length, minutos: Math.round(iso < hoje ? estudado : previsto) };
    });
}
