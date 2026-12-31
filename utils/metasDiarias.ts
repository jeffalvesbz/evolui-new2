import type { Disciplina, SessaoEstudo, Topico } from '../types';
import type { TrilhaSemanalData } from '../stores/useEstudosStore';
import { addDaysISO } from './dateUtils';
import { normalizarLink } from './links';

export type ModalidadeMeta = 'teoria' | 'lei_seca' | 'questao' | 'redacao' | 'revisao';
export type DiaSemana = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom';
export type MinutosPorDia = Record<DiaSemana, number>;

/** O que a conclusão alterou além da própria meta. Usado para desfazer. */
export interface EfeitosConclusao {
    metasCanceladas?: string[];
    metaExtraId?: string;
    topicoConcluido?: { disciplinaId: string; topicoId: string };
    revisoesCriadas?: string[];
    /** Exercícios e revisões que entraram na fila ao terminar o assunto. */
    reposicoes?: string[];
    revisaoConcluida?: boolean;
    trilhaMarcada?: boolean;
    /** O aluno tirou do plano na tela da semana; só volta com o plano do mentor. */
    removida?: boolean;
    /** Saiu da fila porque a etapa ou o assunto foi desligado; volta se for religado. */
    desligada?: boolean;
}

export interface MetaDiaria {
    id: string;
    study_plan_id: string;
    disciplina_id: string | null;
    topico_id: string | null;
    disciplina_nome: string;
    titulo: string;
    modalidade: ModalidadeMeta;
    minutos: number;
    data_original: string;
    data_planejada: string;
    ordem: number;
    status: 'pendente' | 'concluida' | 'cancelada';
    origem: 'trilha' | 'extra' | 'ciclo' | 'reposicao';
    /** Colocada neste dia pela pessoa: não anda no replanejamento enquanto o dia não passar. */
    presa?: boolean;
    /** Revisão agendada que esta meta cumpre. */
    revisao_id?: string | null;
    chave_origem: string | null;
    data_conclusao: string | null;
    sessao_id: string | null;
    efeitos: EfeitosConclusao | null;
}

export type NovaMeta = Omit<MetaDiaria, 'id'>;

/** Período em que o plano ficou parado. O dia `fim` já é de estudo; null = ainda pausado. */
export interface Pausa {
    inicio: string;
    fim: string | null;
}

export const DIAS: DiaSemana[] = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
/** Duração sugerida: revisão e questões são curtas; teoria, lei seca e redação levam 1h. */
export const minutosPadrao = (modalidade: ModalidadeMeta): number =>
    modalidade === 'revisao' || modalidade === 'questao' ? 30 : 60;

export const MODALIDADE_LABEL: Record<ModalidadeMeta, string> = {
    teoria: 'Teoria',
    lei_seca: 'Lei seca',
    questao: 'Questões',
    redacao: 'Redação',
    revisao: 'Revisão',
};

export const isMetaDeEstudo = (modalidade: ModalidadeMeta) =>
    modalidade === 'teoria' || modalidade === 'lei_seca';

export const getDiaSemana = (dataISO: string): DiaSemana =>
    DIAS[(new Date(`${dataISO}T00:00:00Z`).getUTCDay() + 6) % 7];

/** Segunda-feira da semana, no mesmo formato das chaves de trilhas_por_semana. */
export const getSegundaISO = (dataISO: string): string =>
    addDaysISO(dataISO, -DIAS.indexOf(getDiaSemana(dataISO)));

/** Atrasadas primeiro: quem foi planejado antes vem antes. */
export const compararMetas = (a: MetaDiaria, b: MetaDiaria): number =>
    a.data_original.localeCompare(b.data_original) || a.ordem - b.ordem || a.id.localeCompare(b.id);

const minutosValidos = (valor: unknown): number =>
    typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? valor : 0;

/** O que uma atividade precisa informar para ocupar um dia. */
export interface Ocupacao {
    minutos: number;
    modalidade: ModalidadeMeta;
    materia: string;
}

/** Dia dentro de uma pausa com volta marcada. A pausa sem volta congela o plano inteiro. */
export const emPausa = (pausas: Pausa[], dia: string): boolean => pausas.some(p => !!p.fim && dia >= p.inicio && dia < p.fim);

/** Controla o que já ocupa cada dia e diz se mais uma atividade cabe. */
export function criarAgenda(minutosPorDia: MinutosPorDia | null | undefined, limiteTeoria: number | null, pausas: Pausa[] = []) {
    const capacidade = (data: string) => (emPausa(pausas, data) ? 0 : minutosValidos(minutosPorDia?.[getDiaSemana(data)]));
    const maiorCapacidade = Math.max(...DIAS.map(dia => minutosValidos(minutosPorDia?.[dia])));
    const usados = new Map<string, number>();
    const materiasDeTeoria = new Map<string, Set<string>>();

    const cabe = ({ minutos, modalidade, materia }: Ocupacao, dia: string): boolean => {
        const ocupado = usados.get(dia) ?? 0;
        // Maior que qualquer dia: fica sozinha em um dia vazio de maior capacidade
        const temEspaco = minutos > maiorCapacidade
            ? capacidade(dia) === maiorCapacidade && ocupado === 0
            : ocupado + minutos <= capacidade(dia);
        if (!temEspaco) return false;
        if (!limiteTeoria || !isMetaDeEstudo(modalidade)) return true;
        const materias = materiasDeTeoria.get(dia);
        return !materias || materias.has(materia) || materias.size < limiteTeoria;
    };
    const ocupar = ({ minutos, modalidade, materia }: Ocupacao, dia: string) => {
        usados.set(dia, (usados.get(dia) ?? 0) + minutos);
        if (isMetaDeEstudo(modalidade)) {
            materiasDeTeoria.set(dia, (materiasDeTeoria.get(dia) ?? new Set()).add(materia));
        }
    };
    /** Coloca no primeiro dia com espaço a partir de `inicio`. Só chame com alguma capacidade na semana. */
    const encaixar = (atividade: Ocupacao, inicio: string): string => {
        let dia = inicio;
        while (!cabe(atividade, dia)) dia = addDaysISO(dia, 1);
        ocupar(atividade, dia);
        return dia;
    };
    return { maiorCapacidade, ocupar, encaixar };
}

export const ocupacaoDaMeta = (meta: MetaDiaria): Ocupacao => ({
    minutos: meta.minutos,
    modalidade: meta.modalidade,
    materia: meta.disciplina_id ?? meta.disciplina_nome,
});

/** Dia em que a meta ocupa tempo. null quando foi adiantada: é estudo a mais e não empurra o que já estava no dia. */
export const diaOcupado = (meta: MetaDiaria): string | null => {
    const dia = meta.status === 'concluida' ? meta.data_conclusao ?? meta.data_planejada : meta.data_planejada;
    return meta.data_original > dia ? null : dia;
};

/** Presa vale até o dia dela passar; depois, volta para a fila. */
const estaPresa = (meta: MetaDiaria, hoje: string) => !!meta.presa && meta.data_planejada >= hoje;

export interface ResultadoReplanejamento {
    metas: MetaDiaria[];
    /** true quando nenhum dia tem minutos: nada é movido e a tela pede as horas. */
    precisaHoras: boolean;
}

/**
 * Distribui as metas pendentes a partir de hoje, respeitando os minutos de cada dia.
 * As presas ocupam o dia delas primeiro; as adiantadas ficam no dia sem gastar o tempo dele.
 *
 * Com `limiteTeoria`, cada dia recebe teoria de no máximo esse número de matérias.
 *
 * Rodar duas vezes dá o mesmo resultado: a ordem vem de data_original e ordem, que não mudam aqui.
 */
export function replanejarMetas(
    metas: MetaDiaria[],
    minutosPorDia: MinutosPorDia | null | undefined,
    hoje: string,
    limiteTeoria: number | null = null,
    pausas: Pausa[] = []
): ResultadoReplanejamento {
    const agenda = criarAgenda(minutosPorDia, limiteTeoria, pausas);
    const presa = (meta: MetaDiaria) => estaPresa(meta, hoje) && !emPausa(pausas, meta.data_planejada);
    if (agenda.maiorCapacidade === 0) return { metas, precisaHoras: true };

    for (const meta of metas) {
        const fixa = meta.status === 'concluida' || (meta.status === 'pendente' && presa(meta));
        const dia = fixa && diaOcupado(meta);
        if (dia) agenda.ocupar(ocupacaoDaMeta(meta), dia);
    }
    const novaData = new Map<string, string>();
    for (const meta of metas.filter(m => m.status === 'pendente' && !presa(m)).sort(compararMetas)) {
        novaData.set(meta.id, agenda.encaixar(ocupacaoDaMeta(meta), meta.data_original > hoje ? meta.data_original : hoje));
    }

    return {
        precisaHoras: false,
        metas: metas.map(meta => {
            const data = novaData.get(meta.id);
            if (!data || (data === meta.data_planejada && !meta.presa)) return meta;
            return { ...meta, data_planejada: data, ...(meta.presa ? { presa: false } : {}) };
        }),
    };
}

/** Dia em que a pausa sem volta marcada começou, ou null se não há uma. */
export const pausadoDesde = (pausas: Pausa[]): string | null => pausas.find(p => !p.fim)?.inicio ?? null;

/** Pausa em que o dia está, com ou sem volta marcada. */
export const pausaDoDia = (pausas: Pausa[], dia: string): Pausa | null =>
    pausas.find(p => dia >= p.inicio && (!p.fim || dia < p.fim)) ?? null;

export const diasEntre = (de: string, ate: string): number => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);

/** Só as pendentes marcadas de `desde` em diante, com o dia deslocado. */
export function deslocarMetas(metas: MetaDiaria[], desde: string, dias: number): MetaDiaria[] {
    if (dias === 0) return [];
    return metas
        .filter(m => m.status === 'pendente' && m.data_original >= desde)
        .map(m => ({
            ...m,
            data_original: addDaysISO(m.data_original, dias),
            ...(m.presa && m.data_planejada >= desde ? { data_planejada: addDaysISO(m.data_planejada, dias) } : {}),
        }));
}

/**
 * Metas pendentes que precisam andar quando o plano volta: as marcadas para depois do início
 * da pausa vão para a frente pelo número de dias parados. As que já estavam atrasadas ficam.
 */
export const adiarPelaPausa = (metas: MetaDiaria[], inicio: string, volta: string): MetaDiaria[] =>
    deslocarMetas(metas, inicio, Math.max(0, diasEntre(inicio, volta)));

const normalizar = (texto: string) =>
    texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/^[\d.\s)-]+/, '')
        .replace(/\s+/g, ' ')
        .trim();

interface ItemTrilha {
    chave: string;
    disciplina?: Disciplina;
    topico?: Topico;
    disciplinaNome: string;
    titulo: string;
    modalidade: ModalidadeMeta;
    minutos: number;
    orientacao?: Orientacao;
}

/** O que o mentor escreveu na atividade. */
export interface Orientacao {
    dica?: string;
    link?: string;
}

/** Cadernos do mentor, pelos ids de disciplina e tópico do aluno. */
export interface Cadernos {
    dica: string | null;
    links: Record<string, string>;
}

export const SEM_CADERNOS: Cadernos = { dica: null, links: {} };

/** Junta a orientação da atividade com o caderno do assunto (ou da matéria) nas metas de questões. */
export const orientacaoDaMeta = (
    meta: Pick<MetaDiaria, 'modalidade' | 'topico_id' | 'disciplina_id'>,
    propria: Orientacao | undefined,
    cadernos: Cadernos
): Orientacao & { caderno?: string } => {
    if (meta.modalidade !== 'questao') return propria ?? {};
    const bruto = cadernos.links[meta.topico_id ?? ''] ?? cadernos.links[meta.disciplina_id ?? ''];
    const caderno = normalizarLink(bruto ?? '') ?? undefined;
    return {
        caderno,
        dica: propria?.dica ?? (caderno && cadernos.dica ? cadernos.dica : undefined),
        link: propria?.link === caderno ? undefined : propria?.link,
    };
};

/** Um item da trilha é o id de um tópico ou um JSON (gerado pela IA ou copiado do plano do mentor). */
function lerItemTrilha(item: string, disciplinas: Disciplina[]): ItemTrilha | null {
    if (item.trim().startsWith('{')) {
        try {
            const ia = JSON.parse(item);
            if (!ia?.id || !ia?.titulo) return null;
            const nome = String(ia.disciplinaId ?? '');
            const disciplina = disciplinas.find(d => d.id === nome || normalizar(d.nome) === normalizar(nome));
            const topico =
                disciplina?.topicos?.find(t => t.id === ia.topicoId) ??
                disciplina?.topicos?.find(t => normalizar(t.titulo) === normalizar(ia.titulo));
            const link = normalizarLink(String(ia.link ?? '')) ?? undefined;
            const dica = ia.dica ? String(ia.dica) : undefined;
            const minutos = Math.round(Number(ia.duracaoEstimada));
            const modalidade: ModalidadeMeta = Object.keys(MODALIDADE_LABEL).includes(ia.type) ? ia.type : 'teoria';
            return {
                chave: ia.id,
                disciplina,
                topico,
                disciplinaNome: disciplina?.nome ?? nome,
                titulo: ia.titulo,
                ...(dica || link ? { orientacao: { dica, link } } : {}),
                modalidade,
                minutos: minutos >= 1 && minutos <= 1440 ? minutos : minutosPadrao(modalidade),
            };
        } catch {
            return null;
        }
    }
    for (const disciplina of disciplinas) {
        const topico = disciplina.topicos?.find(t => t.id === item);
        if (topico) {
            // Na trilha manual, assunto já concluído só entra como revisão
            const modalidade = topico.concluido ? 'revisao' : 'teoria';
            return {
                chave: item,
                disciplina,
                topico,
                disciplinaNome: disciplina.nome,
                titulo: topico.titulo,
                modalidade,
                minutos: minutosPadrao(modalidade),
            };
        }
    }
    return null;
}

export interface PosicaoTrilha {
    semana: string;
    dia: DiaSemana;
    item: string;
}

export const lerChaveOrigem = (chave: string): PosicaoTrilha => {
    const [semana, dia, item] = chave.split('|');
    return { semana, dia: dia as DiaSemana, item };
};

export interface SincronizacaoTrilha {
    novas: NovaMeta[];
    /** Pendentes cujo item saiu da trilha. */
    removerIds: string[];
    /** Pendentes que o usuário já marcou como concluídas na trilha. */
    concluirIds: string[];
    /** Dica e link do mentor, por chave_origem. */
    orientacoes: Record<string, Orientacao>;
    /** As mesmas dicas e links, juntos por assunto. */
    materiais: Record<string, MaterialAssunto>;
}

export interface MaterialAssunto {
    dicas: string[];
    links: string[];
}

/** Compara a trilha com as metas existentes. Semanas passadas não geram metas novas. */
export function sincronizarComTrilha(params: {
    studyPlanId: string;
    trilhas: Record<string, TrilhaSemanalData>;
    trilhaConclusao: Record<string, boolean>;
    disciplinas: Disciplina[];
    metas: MetaDiaria[];
    hoje: string;
}): SincronizacaoTrilha {
    const { studyPlanId, trilhas, trilhaConclusao, disciplinas, metas, hoje } = params;
    const semanaAtual = getSegundaISO(hoje);
    const existentes = new Set(metas.map(m => m.chave_origem));
    const naTrilha = new Set<string>();
    const novas: NovaMeta[] = [];
    const orientacoes: Record<string, Orientacao> = {};
    const materiais: Record<string, MaterialAssunto> = {};

    for (const [semana, trilha] of Object.entries(trilhas)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(semana)) continue;
        DIAS.forEach((dia, indiceDia) => {
            const ocorrencias = new Map<string, number>();
            (trilha?.[dia] ?? []).forEach((texto, ordem) => {
                const item = lerItemTrilha(texto, disciplinas);
                if (!item) return;
                const n = ocorrencias.get(item.chave) ?? 0;
                ocorrencias.set(item.chave, n + 1);
                const chave = `${semana}|${dia}|${item.chave}|${n}`;
                naTrilha.add(chave);
                if (item.orientacao) orientacoes[chave] = item.orientacao;
                if (item.orientacao && item.topico) {
                    const { dica, link } = item.orientacao;
                    const material = (materiais[item.topico.id] ??= { dicas: [], links: [] });
                    if (dica && !material.dicas.includes(dica)) material.dicas.push(dica);
                    if (link && !material.links.includes(link)) material.links.push(link);
                }

                if (semana < semanaAtual || existentes.has(chave)) return;
                if (trilhaConclusao[`${semana}-${dia}-${item.chave}`]) return;
                // Teoria de assunto já terminado não volta para a fila
                if (item.topico?.concluido && isMetaDeEstudo(item.modalidade)) return;

                const data = addDaysISO(semana, indiceDia);
                novas.push({
                    study_plan_id: studyPlanId,
                    disciplina_id: item.disciplina?.id ?? null,
                    topico_id: item.topico?.id ?? null,
                    disciplina_nome: item.disciplinaNome,
                    titulo: item.titulo,
                    modalidade: item.modalidade,
                    minutos: item.minutos,
                    data_original: data,
                    data_planejada: data,
                    ordem,
                    status: 'pendente',
                    origem: 'trilha',
                    chave_origem: chave,
                    data_conclusao: null,
                    sessao_id: null,
                    efeitos: null,
                });
            });
        });
    }

    const removerIds: string[] = [];
    const concluirIds: string[] = [];
    for (const meta of metas) {
        if (meta.status !== 'pendente' || meta.origem !== 'trilha' || !meta.chave_origem) continue;
        const { semana, dia, item } = lerChaveOrigem(meta.chave_origem);
        // Semana ausente não prova que o item saiu da trilha (ex.: leitura incompleta)
        if (trilhas[semana] && !naTrilha.has(meta.chave_origem)) removerIds.push(meta.id);
        else if (trilhaConclusao[`${semana}-${dia}-${item}`]) concluirIds.push(meta.id);
    }
    return { novas, removerIds, concluirIds, orientacoes, materiais };
}

/** % de acertos do tópico em todas as sessões; null quando ainda não há questões. */
export function calcularAcertos(sessoes: SessaoEstudo[], topicoId: string | null): number | null {
    if (!topicoId) return null;
    let certas = 0;
    let erradas = 0;
    for (const sessao of sessoes) {
        if (sessao.topico_id !== topicoId) continue;
        certas += sessao.questoes_certas ?? 0;
        erradas += sessao.questoes_erradas ?? 0;
    }
    return certas + erradas > 0 ? Math.round((certas / (certas + erradas)) * 100) : null;
}
