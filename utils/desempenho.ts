import type { Disciplina, SessaoEstudo, Simulation } from '../types';
import { addDaysISO } from './dateUtils';
import { getSegundaISO } from './metasDiarias';
import { calcularEtapas, porcentagem, type EtapasDisciplina } from './progressoEtapas';
import { diaDaSessao, tipoDaSessao, type MinutosPorTipo, type TipoDeEstudo } from './resumos';

const somarQuestoes = (sessoes: SessaoEstudo[]) => {
    const certas = sessoes.reduce((total, s) => total + (s.questoes_certas ?? 0), 0);
    return { certas, questoes: certas + sessoes.reduce((total, s) => total + (s.questoes_erradas ?? 0), 0) };
};

export interface Aproveitamento {
    questoes: number;
    certas: number;
    porcentagem: number;
}

const aproveitar = (sessoes: SessaoEstudo[]): Aproveitamento | null => {
    const { certas, questoes } = somarQuestoes(sessoes);
    return questoes ? { certas, questoes, porcentagem: porcentagem(certas, questoes) } : null;
};

const agrupar = <T>(itens: T[], chaveDe: (item: T) => string) => {
    const grupos = new Map<string, T[]>();
    for (const item of itens) {
        const chave = chaveDe(item);
        const grupo = grupos.get(chave);
        if (grupo) grupo.push(item);
        else grupos.set(chave, [item]);
    }
    return grupos;
};

const SEM_MATERIA = 'Outros';

const mapaDeAssuntos = (disciplinas: Disciplina[]) =>
    new Map(disciplinas.flatMap(d => (d.topicos ?? []).map(t => [t.id, { titulo: t.titulo, materia: d.nome }] as const)));

export interface AnaliseDeQuestoes {
    geral: Aproveitamento | null;
    /** `diferenca`: pontos a mais ou a menos que no período anterior. null sem questões antes. */
    materias: (Aproveitamento & { materia: string; diferenca: number | null })[];
    /** Com pelo menos cinco questões, do pior para o melhor. */
    assuntos: (Aproveitamento & { id: string; titulo: string; materia: string })[];
}

/** Menos que isso não diz se a pessoa sabe o assunto. */
export const MINIMO_POR_ASSUNTO = 5;

/** Questões dos últimos `dias`, comparadas com o mesmo tanto de dias antes. null = tudo. */
export function analisarQuestoes(disciplinas: Disciplina[], sessoes: SessaoEstudo[], hoje: string, dias: number | null): AnaliseDeQuestoes {
    const inicio = dias === null ? '' : addDaysISO(hoje, 1 - dias);
    const antes = dias === null ? '' : addDaysISO(hoje, 1 - 2 * dias);
    const assuntos = mapaDeAssuntos(disciplinas);
    const materiaDe = (s: SessaoEstudo) => assuntos.get(s.topico_id)?.materia ?? SEM_MATERIA;
    const doPeriodo = sessoes.filter(s => diaDaSessao(s) >= inicio && diaDaSessao(s) <= hoje);
    const anteriores = agrupar(dias === null ? [] : sessoes.filter(s => diaDaSessao(s) >= antes && diaDaSessao(s) < inicio), materiaDe);

    return {
        geral: aproveitar(doPeriodo),
        materias: [...agrupar(doPeriodo, materiaDe)].flatMap(([materia, grupo]) => {
            const agora = aproveitar(grupo);
            const passado = aproveitar(anteriores.get(materia) ?? []);
            return agora ? [{ materia, ...agora, diferenca: passado && agora.porcentagem - passado.porcentagem }] : [];
        }),
        assuntos: [...agrupar(doPeriodo.filter(s => assuntos.has(s.topico_id)), s => s.topico_id)]
            .flatMap(([id, grupo]) => {
                const total = aproveitar(grupo);
                return total && total.questoes >= MINIMO_POR_ASSUNTO ? [{ id, ...assuntos.get(id)!, ...total }] : [];
            })
            .sort((a, b) => a.porcentagem - b.porcentagem || b.questoes - a.questoes),
    };
}

export interface MateriaDoPlano extends EtapasDisciplina {
    questoesFeitas: number;
    /** null sem questões. */
    acertos: number | null;
    minutos: number;
}

/** O que já foi feito em cada matéria: assuntos, questões, revisões e tempo. */
export function resumirPlano(params: Parameters<typeof calcularEtapas>[0]) {
    const { geral, disciplinas } = calcularEtapas(params);
    const porAssunto = agrupar(params.sessoes, s => s.topico_id);
    return {
        geral,
        materias: disciplinas.map((d): MateriaDoPlano => {
            const sessoes = d.assuntos.flatMap(a => porAssunto.get(a.id) ?? []);
            const total = aproveitar(sessoes);
            return {
                ...d,
                questoesFeitas: total?.questoes ?? 0,
                acertos: total?.porcentagem ?? null,
                minutos: Math.round(sessoes.reduce((soma, s) => soma + (s.tempo_estudado ?? 0), 0) / 60),
            };
        }),
    };
}

/** Um tempo de estudo, vindo do cronômetro, de um lançamento ou de um simulado. */
export interface Registro {
    dia: string;
    minutos: number;
    materia: string;
    tipo: keyof MinutosPorTipo;
    /** Hora do dia em que foi registrado. */
    hora: number | null;
}

/** `tipos` diz de que atividade do plano veio cada sessão. */
export function juntarRegistros(disciplinas: Disciplina[], sessoes: SessaoEstudo[], simulados: Simulation[], tipos: Map<string, TipoDeEstudo>, hoje: string): Registro[] {
    const assuntos = mapaDeAssuntos(disciplinas);
    return [
        ...sessoes.map((s): Registro => ({
            dia: diaDaSessao(s),
            minutos: (s.tempo_estudado ?? 0) / 60,
            materia: assuntos.get(s.topico_id)?.materia ?? SEM_MATERIA,
            tipo: tipoDaSessao(s, tipos),
            hora: s.created_at ? new Date(s.created_at).getHours() : null,
        })),
        ...simulados.map((s): Registro => ({
            dia: s.date.slice(0, 10), minutos: s.duration_minutes, materia: 'Simulados', tipo: 'questoes', hora: null,
        })),
    ].filter(r => r.minutos > 0 && r.dia && r.dia <= hoje);
}

export const somarMinutos = (registros: Registro[]) => Math.round(registros.reduce((total, r) => total + r.minutos, 0));

export const somarTipos = (registros: Registro[]): MinutosPorTipo => {
    const tipos: MinutosPorTipo = { teoria: 0, questoes: 0, revisao: 0, outro: 0 };
    for (const r of registros) tipos[r.tipo] += r.minutos;
    return tipos;
};

export const tempoPorMateria = (registros: Registro[]) =>
    [...agrupar(registros, r => r.materia)]
        .map(([materia, grupo]) => ({ materia, minutos: somarMinutos(grupo), tipos: somarTipos(grupo) }))
        .sort((a, b) => b.minutos - a.minutos || a.materia.localeCompare(b.materia));

export type Intervalo = 'dia' | 'semana' | 'mes';

/** Últimos 30 dias, 12 semanas ou 12 meses, do mais antigo para o atual. `inicio` é o primeiro dia de cada um. */
export function tempoPorIntervalo(registros: Registro[], hoje: string, intervalo: Intervalo): { inicio: string; tipos: MinutosPorTipo }[] {
    const [ano, mes] = hoje.split('-').map(Number);
    const inicios =
        intervalo === 'dia' ? Array.from({ length: 30 }, (_, i) => addDaysISO(hoje, i - 29))
        : intervalo === 'semana' ? Array.from({ length: 12 }, (_, i) => addDaysISO(getSegundaISO(hoje), (i - 11) * 7))
        : Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(ano, mes - 12 + i, 1)).toISOString().slice(0, 10));
    const inicioDe = (dia: string) => (intervalo === 'dia' ? dia : intervalo === 'semana' ? getSegundaISO(dia) : `${dia.slice(0, 7)}-01`);
    const grupos = agrupar(registros, r => inicioDe(r.dia));
    return inicios.map(inicio => ({ inicio, tipos: somarTipos(grupos.get(inicio) ?? []) }));
}

/** Maior sequência de dias seguidos de estudo. */
export function melhorSequencia(dias: Iterable<string>): number {
    const todos = new Set(dias);
    let melhor = 0;
    for (const dia of todos) {
        if (todos.has(addDaysISO(dia, -1))) continue;
        let fim = dia;
        let total = 1;
        while (todos.has((fim = addDaysISO(fim, 1)))) total++;
        melhor = Math.max(melhor, total);
    }
    return melhor;
}

export interface SimuladoComNota extends Simulation {
    total: number;
    nota: number;
    liquida: number;
}

/** Do mais recente para o mais antigo. */
export const darNotas = (simulados: Simulation[]): SimuladoComNota[] =>
    simulados
        .map(s => {
            const total = s.correct + s.wrong + (s.blank ?? 0);
            return { ...s, date: s.date.slice(0, 10), total, nota: porcentagem(s.correct, total), liquida: s.correct - s.wrong };
        })
        .sort((a, b) => b.date.localeCompare(a.date));
