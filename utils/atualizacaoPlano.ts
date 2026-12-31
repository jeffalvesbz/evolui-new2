import { addDaysISO } from './dateUtils';
import { DIAS, getSegundaISO, type DiaSemana, type MinutosPorDia, type ModalidadeMeta } from './metasDiarias';
import type { AtividadePlano, PlanoCargo } from './planoCargo';

/** O plano como vai para o aluno: o plano geral mais a data da prova. */
export type PlanoEnviado = PlanoCargo & { dataProva: string | null };

type Trilha = Record<DiaSemana, string[]>;
type Trilhas = Record<string, Trilha>;

export interface MetaAluno {
    id: string;
    chave_origem: string | null;
    modalidade: ModalidadeMeta;
    minutos: number;
}

/** Como está hoje a cópia do aluno. */
export interface CopiaAluno {
    disciplinas: { id: string; nome: string; topicos: { id: string; titulo: string }[] }[];
    trilhas: Record<string, Partial<Trilha>>;
    conclusao: Record<string, boolean>;
    minutosPorDia: MinutosPorDia | null;
    dataProva: string | null;
    ciclos: { id: string; etapas: { disciplina_id: string; minutos: number }[] }[];
    metasPendentes: MetaAluno[];
}

export interface MudancasPlano {
    ids: Record<string, string>;
    disciplinasNovas: { id: string; nome: string }[];
    topicosNovos: { id: string; disciplina_id: string; titulo: string }[];
    disciplinasRenomeadas: { id: string; nome: string }[];
    topicosRenomeados: { id: string; nome: string }[];
    trilhas: Record<string, Partial<Trilha>>;
    metas: {
        id: string; modalidade: ModalidadeMeta; minutos: number; titulo: string;
        disciplina_nome: string; disciplina_id: string; topico_id: string | null;
    }[];
    minutosPorDia?: MinutosPorDia;
    dataProva?: string | null;
    ciclo?: { id: string | null; etapas: { disciplina_id: string; minutos: number }[] };
}

export interface ResultadoAtualizacao {
    mudancas: MudancasPlano;
    /** O que muda para o aluno, em frases curtas. Vazio = nada muda. */
    resumo: string[];
    /** Mudanças do mentor que não entram porque o aluno já tinha mexido ali. */
    mantidas: number;
}

export interface EntradaAtualizacao {
    /** Versão que o aluno recebeu por último */
    base: PlanoEnviado;
    novo: PlanoEnviado;
    /** id no plano geral -> id na cópia do aluno */
    ids: Record<string, string>;
    /** Segunda-feira da semana 1 do aluno */
    inicio: string;
    hoje: string;
    aluno: CopiaAluno;
    /** `restaurar` deixa a trilha, as horas e o ciclo iguais aos do mentor desta semana em diante. */
    modo: 'atualizar' | 'restaurar';
}

interface Local {
    semana: string;
    dia: DiaSemana;
    texto: string;
}

const chave = (texto: string) => texto.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const temHoras = (m: MinutosPorDia | null): m is MinutosPorDia => !!m && DIAS.some(d => m[d] > 0);
const mesmasHoras = (a: MinutosPorDia | null, b: MinutosPorDia | null) => DIAS.every(d => (a?.[d] ?? 0) === (b?.[d] ?? 0));

const lerItem = (texto: string): any => {
    if (!texto.trim().startsWith('{')) return null;
    try {
        return JSON.parse(texto);
    } catch {
        return null;
    }
};

/** Compara o que o mentor define na atividade; o título muda sozinho quando o assunto é renomeado. */
const mesmoConteudo = (a: any, b: any) =>
    ['disciplinaId', 'topicoId', 'type', 'duracaoEstimada', 'dica', 'link'].every(c => (a[c] ?? null) === (b[c] ?? null));

const mesmaAtividade = (a: AtividadePlano, b: AtividadePlano) =>
    (['materiaId', 'assuntoId', 'modalidade', 'minutos', 'dica', 'link'] as const).every(c => (a[c] ?? null) === (b[c] ?? null));

const mapaAtividades = (plano: PlanoEnviado, inicio: string) => {
    const mapa = new Map<string, { semana: string; dia: DiaSemana; atividade: AtividadePlano }>();
    plano.semanas.forEach((s, i) => {
        const semana = addDaysISO(inicio, 7 * i);
        for (const dia of DIAS) for (const atividade of s[dia]) mapa.set(atividade.id, { semana, dia, atividade });
    });
    return mapa;
};

export function calcularAtualizacao(entrada: EntradaAtualizacao): ResultadoAtualizacao {
    const { base, novo, inicio, hoje, aluno, modo } = entrada;
    const restaurar = modo === 'restaurar';
    const semanaAtual = getSegundaISO(hoje);
    const ids = { ...entrada.ids };
    const mudancas: MudancasPlano = {
        ids, disciplinasNovas: [], topicosNovos: [], disciplinasRenomeadas: [], topicosRenomeados: [], trilhas: {}, metas: [],
    };
    const resumo: string[] = [];
    let mantidas = 0;

    // --- Matérias e assuntos: entram e mudam de nome, nunca são apagados (guardam o histórico do aluno)
    const nomes = new Map<string, string>();
    const existentes = new Set<string>();
    for (const d of aluno.disciplinas) {
        existentes.add(d.id);
        nomes.set(d.id, d.nome);
        for (const t of d.topicos) {
            existentes.add(t.id);
            nomes.set(t.id, t.titulo);
        }
    }
    const nomeBase = new Map(base.materias.flatMap(m => [[m.id, m.nome] as const, ...m.assuntos.map(a => [a.id, a.nome] as const)]));
    const usados = new Set(Object.values(ids));
    let nomesTrocados = 0;

    /** Devolve o id na cópia, ou null se o aluno apagou e a escolha dele vale. */
    const ligar = (
        origem: { id: string; nome: string },
        candidatos: { id: string; nome: string }[],
        criar: (id: string) => void,
        renomear: (id: string) => void
    ): string | null => {
        const atual = ids[origem.id];
        if (atual && existentes.has(atual)) {
            const nomeAluno = nomes.get(atual)!;
            if (nomeAluno !== origem.nome) {
                const anterior = nomeBase.get(origem.id);
                if (restaurar || nomeAluno === anterior) {
                    renomear(atual);
                    nomes.set(atual, origem.nome);
                    nomesTrocados++;
                } else if (anterior !== origem.nome) mantidas++;
            }
            return atual;
        }
        if (atual && !restaurar) return null;
        // O aluno pode já ter cadastrado por conta própria
        const igual = candidatos.find(c => !usados.has(c.id) && chave(c.nome) === chave(origem.nome));
        const id = igual?.id ?? crypto.randomUUID();
        ids[origem.id] = id;
        usados.add(id);
        if (!igual) {
            criar(id);
            existentes.add(id);
            nomes.set(id, origem.nome);
        }
        return id;
    };

    for (const materia of novo.materias) {
        const disciplinaId = ligar(
            materia,
            aluno.disciplinas,
            id => mudancas.disciplinasNovas.push({ id, nome: materia.nome }),
            id => mudancas.disciplinasRenomeadas.push({ id, nome: materia.nome })
        );
        if (!disciplinaId) continue;
        const topicos = aluno.disciplinas.find(d => d.id === disciplinaId)?.topicos.map(t => ({ id: t.id, nome: t.titulo })) ?? [];
        for (const assunto of materia.assuntos) {
            ligar(
                assunto,
                topicos,
                id => mudancas.topicosNovos.push({ id, disciplina_id: disciplinaId, titulo: assunto.nome }),
                id => mudancas.topicosRenomeados.push({ id, nome: assunto.nome })
            );
        }
    }
    const materiasNovas = mudancas.disciplinasNovas.length;
    if (materiasNovas) resumo.push(materiasNovas <= 3
        ? `${materiasNovas === 1 ? 'Matéria nova' : 'Matérias novas'}: ${mudancas.disciplinasNovas.map(d => d.nome).join(', ')}`
        : contar(materiasNovas, 'matéria nova', 'matérias novas'));
    if (mudancas.topicosNovos.length) resumo.push(contar(mudancas.topicosNovos.length, 'assunto novo', 'assuntos novos'));
    if (nomesTrocados) resumo.push(contar(nomesTrocados, 'nome corrigido', 'nomes corrigidos'));

    // --- Trilha
    const gerar = (a: AtividadePlano): any => {
        const disciplinaId = ids[a.materiaId];
        if (!disciplinaId || !existentes.has(disciplinaId)) return null;
        const topicoId = a.assuntoId ? ids[a.assuntoId] : undefined;
        if (a.assuntoId && (!topicoId || !existentes.has(topicoId))) return null;
        return {
            id: a.id,
            titulo: nomes.get(topicoId ?? disciplinaId),
            disciplinaId,
            ...(topicoId ? { topicoId } : {}),
            type: a.modalidade,
            duracaoEstimada: a.minutos,
            ...(a.dica ? { dica: a.dica } : {}),
            ...(a.link ? { link: a.link } : {}),
        };
    };
    /** Como a atividade chegou ao aluno na versão anterior, mesmo que o assunto tenha sido apagado depois. */
    const gerarBase = (a: AtividadePlano) => ({
        disciplinaId: entrada.ids[a.materiaId], topicoId: a.assuntoId ? entrada.ids[a.assuntoId] : undefined,
        type: a.modalidade, duracaoEstimada: a.minutos, dica: a.dica, link: a.link,
    });

    const trilhas: Trilhas = {};
    const locais = new Map<string, Local>();
    for (const [semana, dias] of Object.entries(aluno.trilhas)) {
        trilhas[semana] = Object.fromEntries(DIAS.map(d => [d, [...(dias?.[d] ?? [])]])) as Trilha;
        for (const dia of DIAS) for (const texto of trilhas[semana][dia]) {
            const id = lerItem(texto)?.id;
            if (id) locais.set(id, { semana, dia, texto });
        }
    }
    const semanaDe = (semana: string): Trilha =>
        (trilhas[semana] ??= Object.fromEntries(DIAS.map(d => [d, [] as string[]])) as Trilha);
    const concluida = (l: Local, id: string) => !!aluno.conclusao[`${l.semana}-${l.dia}-${id}`];
    const metaDe = (l: Local, id: string) =>
        aluno.metasPendentes.find(m => m.chave_origem === `${l.semana}|${l.dia}|${id}|0`);
    const atualizarMeta = (l: Local, item: any) => {
        const meta = metaDe(l, item.id);
        if (meta) mudancas.metas.push({
            id: meta.id, modalidade: item.type, minutos: item.duracaoEstimada, titulo: item.titulo,
            disciplina_nome: nomes.get(item.disciplinaId) ?? '', disciplina_id: item.disciplinaId, topico_id: item.topicoId ?? null,
        });
    };

    const antes = mapaAtividades(base, inicio);
    const depois = mapaAtividades(novo, inicio);
    const conta = { novas: 0, mudaram: 0, sairam: 0 };

    if (restaurar) {
        const semanas = new Set([...Object.keys(trilhas), ...[...depois.values()].map(d => d.semana)].filter(s => s >= semanaAtual));
        let mudou = 0;
        for (const semana of semanas) {
            const anterior = JSON.stringify(trilhas[semana] ?? null);
            const feitos = Object.fromEntries(DIAS.map(dia => [dia, (trilhas[semana]?.[dia] ?? []).filter(texto =>
                aluno.conclusao[`${semana}-${dia}-${lerItem(texto)?.id ?? texto}`])])) as Trilha;
            const nova = semanaDe(semana);
            for (const dia of DIAS) nova[dia] = feitos[dia];
            for (const [id, d] of depois) {
                if (d.semana !== semana) continue;
                const local = locais.get(id);
                if (local && (concluida(local, id) || local.semana < semanaAtual)) continue;
                const item = gerar(d.atividade);
                if (!item) continue;
                nova[d.dia].push(JSON.stringify(item));
                const meta = metaDe({ semana, dia: d.dia, texto: '' }, id);
                if (meta && local && (!mesmoConteudo(lerItem(local.texto), item) || meta.modalidade !== item.type || meta.minutos !== item.duracaoEstimada)) {
                    atualizarMeta({ semana, dia: d.dia, texto: '' }, item);
                    mudou++;
                }
            }
            if (!mesmaSemana(anterior, nova)) mudou++;
        }
        if (mudou) resumo.push('A trilha desta semana em diante volta a ser a do mentor');
    } else {
        for (const [id, d] of depois) {
            const anterior = antes.get(id);
            const local = locais.get(id);
            const item = gerar(d.atividade);
            if (!anterior) {
                if (d.semana < semanaAtual || local) continue;
                if (!item) {
                    mantidas++;
                    continue;
                }
                semanaDe(d.semana)[d.dia].push(JSON.stringify(item));
                conta.novas++;
                continue;
            }
            const mudouLugar = anterior.semana !== d.semana || anterior.dia !== d.dia;
            const atividadeBase = gerarBase(anterior.atividade);
            const mudouConteudo = !mesmaAtividade(anterior.atividade, d.atividade);
            if (!local) {
                if ((mudouLugar || mudouConteudo) && d.semana >= semanaAtual) mantidas++;
                continue;
            }
            // O que já foi feito ou ficou em semana passada não muda
            if (concluida(local, id) || local.semana < semanaAtual) continue;

            const meta = metaDe(local, id);
            const metaEditada = !!meta && (meta.modalidade !== anterior.atividade.modalidade || meta.minutos !== anterior.atividade.minutos);
            const conteudoDoAluno = metaEditada || !mesmoConteudo(lerItem(local.texto), atividadeBase);
            const lugarDoAluno = local.semana !== anterior.semana || local.dia !== anterior.dia;

            const trocar = !!item && !conteudoDoAluno;
            const texto = trocar ? JSON.stringify(item) : local.texto;
            // Mover recria a meta, então uma meta editada pelo aluno também fica onde está
            const move = mudouLugar && !lugarDoAluno && !metaEditada && d.semana >= semanaAtual;
            const lista = trilhas[local.semana][local.dia];
            const posicao = lista.indexOf(local.texto);
            if (move) {
                lista.splice(posicao, 1);
                semanaDe(d.semana)[d.dia].push(texto);
            } else if (trocar && (mudouConteudo || lerItem(local.texto).titulo !== item.titulo)) {
                lista[posicao] = texto;
                atualizarMeta(local, item);
            }
            if (move || (trocar && mudouConteudo)) conta.mudaram++;
            if ((mudouConteudo && !trocar) || (mudouLugar && !move)) mantidas++;
        }
        for (const [id, anterior] of antes) {
            const local = locais.get(id);
            if (depois.has(id) || !local || concluida(local, id) || local.semana < semanaAtual) continue;
            const meta = metaDe(local, id);
            const mexeu = local.semana !== anterior.semana || local.dia !== anterior.dia
                || !mesmoConteudo(lerItem(local.texto), gerarBase(anterior.atividade))
                || (!!meta && (meta.modalidade !== anterior.atividade.modalidade || meta.minutos !== anterior.atividade.minutos));
            if (mexeu) {
                mantidas++;
                continue;
            }
            const lista = trilhas[local.semana][local.dia];
            lista.splice(lista.indexOf(local.texto), 1);
            conta.sairam++;
        }
        if (conta.novas) resumo.push(contar(conta.novas, 'atividade nova', 'atividades novas'));
        if (conta.mudaram) resumo.push(contar(conta.mudaram, 'atividade mudou', 'atividades mudaram'));
        if (conta.sairam) resumo.push(contar(conta.sairam, 'atividade saiu', 'atividades saíram'));
    }
    mudancas.trilhas = trilhas;

    // --- Horas por dia
    if (temHoras(novo.minutosPorDia) && !mesmasHoras(novo.minutosPorDia, aluno.minutosPorDia)) {
        if (restaurar || mesmasHoras(aluno.minutosPorDia, base.minutosPorDia)) {
            mudancas.minutosPorDia = novo.minutosPorDia;
            resumo.push('Tempo de estudo por dia');
        } else if (!mesmasHoras(novo.minutosPorDia, base.minutosPorDia)) mantidas++;
    }

    // --- Data da prova
    if (novo.dataProva && novo.dataProva !== aluno.dataProva) {
        if (restaurar || aluno.dataProva === base.dataProva) {
            mudancas.dataProva = novo.dataProva;
            resumo.push(`Prova em ${novo.dataProva.split('-').reverse().join('/')}`);
        } else if (novo.dataProva !== base.dataProva) mantidas++;
    }

    // --- Ciclo
    const etapas = (plano: PlanoEnviado) =>
        plano.ciclo.filter(e => ids[e.materiaId] && existentes.has(ids[e.materiaId])).map(e => ({ disciplina_id: ids[e.materiaId], minutos: e.minutos }));
    const assinatura = (lista: { disciplina_id: string; minutos: number }[]) => lista.map(e => `${e.disciplina_id}:${e.minutos}`).join('|');
    const novasEtapas = etapas(novo);
    if (novasEtapas.length && !aluno.ciclos.some(c => assinatura(c.etapas) === assinatura(novasEtapas))) {
        const antigas = assinatura(etapas(base));
        const doMentor = antigas ? aluno.ciclos.find(c => assinatura(c.etapas) === antigas) : undefined;
        if (restaurar || doMentor || !antigas) {
            mudancas.ciclo = { id: doMentor?.id ?? null, etapas: novasEtapas };
            resumo.push(doMentor ? 'Ciclo de matérias' : 'Ciclo do mentor');
        } else if (assinatura(novasEtapas) !== antigas) mantidas++;
    }

    return { mudancas, resumo, mantidas };
}

const mesmaSemana = (anterior: string, nova: Trilha): boolean => {
    const a = JSON.parse(anterior) as Trilha | null;
    return DIAS.every(d => {
        const antes = a?.[d] ?? [];
        return antes.length === nova[d].length && antes.every((texto, i) => {
            const [x, y] = [lerItem(texto), lerItem(nova[d][i])];
            return x && y ? x.id === y.id && x.titulo === y.titulo && mesmoConteudo(x, y) : texto === nova[d][i];
        });
    });
};

/** JSON com chaves em ordem, sem os cadernos: eles chegam ao aluno na hora, sem envio. */
const canonico = (valor: unknown): string =>
    JSON.stringify(valor, (chaveAtual, v) => {
        if (chaveAtual === 'caderno' || chaveAtual === 'dicaCaderno') return undefined;
        return v && typeof v === 'object' && !Array.isArray(v)
            ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
            : v;
    });

export const mesmoPlano = (a: PlanoEnviado, b: PlanoEnviado): boolean => canonico(a) === canonico(b);
