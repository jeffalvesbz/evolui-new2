import type { Disciplina, SessaoEstudo } from '../types';
import { addDaysISO } from './dateUtils';
import { diasEntre, type MetaDiaria, type ModalidadeMeta } from './metasDiarias';

export const diaDaSessao = (sessao: Pick<SessaoEstudo, 'data_estudo'>) => (sessao.data_estudo ?? '').slice(0, 10);
const minutosDe = (sessoes: SessaoEstudo[]) => Math.round(sessoes.reduce((total, s) => total + (s.tempo_estudado ?? 0), 0) / 60);

/** As três cores do app: azul, verde e salmão. */
export type TipoDeEstudo = 'teoria' | 'questoes' | 'revisao';
export const tipoDa = (modalidade: ModalidadeMeta): TipoDeEstudo =>
    modalidade === 'questao' ? 'questoes' : modalidade === 'revisao' ? 'revisao' : 'teoria';

/** Minutos de cada tipo. `outro` é o cronômetro usado sem uma atividade do plano. */
export type MinutosPorTipo = Record<TipoDeEstudo | 'outro', number>;

/** Sem atividade do plano, uma sessão com questões ainda é de questões. */
export const tipoDaSessao = (s: SessaoEstudo, tipos: Map<string, TipoDeEstudo>): keyof MinutosPorTipo =>
    tipos.get(s.id) ?? ((s.questoes_certas ?? 0) + (s.questoes_erradas ?? 0) > 0 ? 'questoes' : 'outro');

const separarPorTipo = (sessoes: SessaoEstudo[], tipos: Map<string, TipoDeEstudo>): MinutosPorTipo => {
    const minutos: MinutosPorTipo = { teoria: 0, questoes: 0, revisao: 0, outro: 0 };
    for (const s of sessoes) minutos[tipoDaSessao(s, tipos)] += (s.tempo_estudado ?? 0) / 60;
    return minutos;
};

/** Questões e porcentagem de acertos. null quando não há questão registrada. */
export function acertosDe(sessoes: SessaoEstudo[]): { questoes: number; porcentagem: number } | null {
    const certas = sessoes.reduce((total, s) => total + (s.questoes_certas ?? 0), 0);
    const questoes = certas + sessoes.reduce((total, s) => total + (s.questoes_erradas ?? 0), 0);
    return questoes ? { questoes, porcentagem: Math.round((certas / questoes) * 100) } : null;
}

/** Dias de estudo em sequência até hoje. Sem estudo hoje, a sequência de ontem ainda vale. */
export function diasSeguidos(sessoes: SessaoEstudo[], hoje: string): number {
    const dias = new Set(sessoes.map(diaDaSessao));
    let dia = dias.has(hoje) ? hoje : addDaysISO(hoje, -1);
    let total = 0;
    while (dias.has(dia)) {
        total++;
        dia = addDaysISO(dia, -1);
    }
    return total;
}

export interface ResumoDoDia {
    feitas: number;
    total: number;
    minutosFeitos: number;
    minutosTotal: number;
    materias: number;
}

/** Conta as atividades do dia, já separadas pela tela. */
export function resumirDia(metas: MetaDiaria[]): ResumoDoDia {
    const feitas = metas.filter(m => m.status === 'concluida');
    const somar = (lista: MetaDiaria[]) => lista.reduce((total, m) => total + m.minutos, 0);
    return {
        feitas: feitas.length,
        total: metas.length,
        minutosFeitos: somar(feitas),
        minutosTotal: somar(metas),
        materias: new Set(metas.map(m => m.disciplina_id ?? m.disciplina_nome)).size,
    };
}

export interface ResumoDosEstudos {
    /** Assuntos do edital já estudados, em porcentagem. null sem assuntos cadastrados. */
    edital: number | null;
    minutos: number;
    dias: number;
    acertos30: number | null;
    /** Da menor para a maior porcentagem. */
    acertosPorMateria: { materia: string; questoes: number; porcentagem: number }[];
    /** Minutos desde `segunda`. */
    tempoPorMateria: { materia: string; minutos: number; tipos: MinutosPorTipo }[];
    /** Os sete dias a partir de `segunda`. */
    tempoPorDia: MinutosPorTipo[];
    ultimos: { id: string; titulo: string; materia: string; minutos: number; dia: string }[];
}

const SEM_ASSUNTO = { titulo: 'Estudo sem assunto', materia: 'Outros' };

export function resumirEstudos(disciplinas: Disciplina[], sessoes: SessaoEstudo[], metas: MetaDiaria[], hoje: string, segunda: string): ResumoDosEstudos {
    const doEdital = disciplinas.filter(d => !d.is_deck_only);
    const topicos = doEdital.flatMap(d => d.topicos ?? []);
    const assuntos = new Map(disciplinas.flatMap(d => (d.topicos ?? []).map(t => [t.id, { titulo: t.titulo, materia: d.nome }] as const)));
    const assuntoDe = (s: SessaoEstudo) => assuntos.get(s.topico_id) ?? SEM_ASSUNTO;

    const tipos = new Map(metas.flatMap(m => (m.sessao_id ? [[m.sessao_id, tipoDa(m.modalidade)] as const] : [])));

    const porMateria = (lista: SessaoEstudo[]) => {
        const grupos = new Map<string, SessaoEstudo[]>();
        for (const s of lista) grupos.set(assuntoDe(s).materia, [...(grupos.get(assuntoDe(s).materia) ?? []), s]);
        return [...grupos].map(([materia, doGrupo]) => ({ materia, doGrupo }));
    };
    const entre = (de: string) => sessoes.filter(s => diaDaSessao(s) >= de && diaDaSessao(s) <= hoje);
    const em30 = entre(addDaysISO(hoje, -29));
    const ordem = (s: SessaoEstudo) => `${diaDaSessao(s)}|${s.created_at ?? ''}`;

    return {
        edital: topicos.length ? Math.round((topicos.filter(t => t.concluido).length / topicos.length) * 100) : null,
        minutos: minutosDe(sessoes),
        dias: new Set(sessoes.map(diaDaSessao)).size,
        acertos30: acertosDe(em30)?.porcentagem ?? null,
        acertosPorMateria: porMateria(em30)
            .flatMap(({ materia, doGrupo }) => { const acertos = acertosDe(doGrupo); return acertos ? [{ materia, ...acertos }] : []; })
            .sort((a, b) => a.porcentagem - b.porcentagem || a.materia.localeCompare(b.materia)),
        tempoPorMateria: porMateria(entre(segunda))
            .map(({ materia, doGrupo }) => ({ materia, minutos: minutosDe(doGrupo), tipos: separarPorTipo(doGrupo, tipos) }))
            .filter(x => x.minutos > 0)
            .sort((a, b) => b.minutos - a.minutos || a.materia.localeCompare(b.materia)),
        tempoPorDia: Array.from({ length: 7 }, (_, i) => separarPorTipo(sessoes.filter(s => diaDaSessao(s) === addDaysISO(segunda, i)), tipos)),
        ultimos: [...sessoes]
            .sort((a, b) => ordem(b).localeCompare(ordem(a)))
            .slice(0, 4)
            .map(s => ({ id: s.id, ...assuntoDe(s), minutos: minutosDe([s]), dia: diaDaSessao(s) })),
    };
}

/** O que a pessoa já fez no assunto de uma atividade. */
export function historicoDoAssunto(sessoes: SessaoEstudo[], topicoId: string | null, hoje: string) {
    const doAssunto = topicoId ? sessoes.filter(s => s.topico_id === topicoId) : [];
    const ultimo = doAssunto.map(diaDaSessao).filter(dia => dia <= hoje).sort().pop();
    return {
        minutos: minutosDe(doAssunto),
        acertos: acertosDe(doAssunto)?.porcentagem ?? null,
        diasDesdeUltimo: ultimo ? diasEntre(ultimo, hoje) : null,
    };
}
