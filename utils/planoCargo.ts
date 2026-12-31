import { DIAS, type DiaSemana, type MinutosPorDia, type ModalidadeMeta } from './metasDiarias';

export interface AssuntoPlano {
    id: string;
    nome: string;
}

export interface MateriaPlano {
    id: string;
    nome: string;
    assuntos: AssuntoPlano[];
}

export interface AtividadePlano {
    id: string;
    materiaId: string;
    /** null = matéria inteira, sem assunto definido */
    assuntoId: string | null;
    modalidade: ModalidadeMeta;
    minutos: number;
    /** Como fazer a atividade, nas palavras do mentor */
    dica?: string;
    /** Sempre http(s), já passado por normalizarLink */
    link?: string;
}

export type SemanaPlano = Record<DiaSemana, AtividadePlano[]>;

export interface EtapaCiclo {
    id: string;
    materiaId: string;
    minutos: number;
}

/** Plano geral de um cargo. Os ids não mudam, para ligar a cópia do aluno à origem. */
export interface PlanoCargo {
    materias: MateriaPlano[];
    /** Semana 1, semana 2… contadas a partir do início do aluno, não de uma data. */
    semanas: SemanaPlano[];
    ciclo: EtapaCiclo[];
    minutosPorDia: MinutosPorDia;
}

const novoId = () => crypto.randomUUID();
const chave = (texto: string) => texto.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
const porDia = <T>(valor: (dia: DiaSemana) => T) =>
    Object.fromEntries(DIAS.map(dia => [dia, valor(dia)])) as Record<DiaSemana, T>;

export const semanaVazia = (): SemanaPlano => porDia(() => []);

export const planoVazio = (): PlanoCargo => ({
    materias: [],
    semanas: [semanaVazia()],
    ciclo: [],
    minutosPorDia: porDia(() => 0),
});

/** Completa o que faltar no JSON do banco (um cargo novo chega como {}). */
export const lerPlano = (json: Partial<PlanoCargo> | null | undefined): PlanoCargo => {
    const vazio = planoVazio();
    return {
        materias: json?.materias ?? [],
        semanas: json?.semanas?.length ? json.semanas.map(s => ({ ...semanaVazia(), ...s })) : vazio.semanas,
        ciclo: json?.ciclo ?? [],
        minutosPorDia: { ...vazio.minutosPorDia, ...json?.minutosPorDia },
    };
};

/** Um nome por linha. Ignora linhas vazias e o que já existe em `existentes`. */
export const lerLista = (texto: string, existentes: { nome: string }[] = []): string[] => {
    const vistos = new Set(existentes.map(e => chave(e.nome)));
    return texto
        .split('\n')
        .map(linha => linha.replace(/^\s*[-•*]\s+/, '').trim().replace(/\s+/g, ' '))
        .filter(nome => {
            if (!nome || vistos.has(chave(nome))) return false;
            vistos.add(chave(nome));
            return true;
        });
};

export const novaMateria = (nome: string, assuntos: string[] = []): MateriaPlano => ({
    id: novoId(),
    nome,
    assuntos: assuntos.map(novoAssunto),
});

export const novoAssunto = (nome: string): AssuntoPlano => ({ id: novoId(), nome });

const filtrarAtividades = (plano: PlanoCargo, manter: (a: AtividadePlano) => boolean): SemanaPlano[] =>
    plano.semanas.map(semana => porDia(dia => semana[dia].filter(manter)));

/** Tira a matéria e tudo que dependia dela na semana e no ciclo. */
export const removerMateria = (plano: PlanoCargo, materiaId: string): PlanoCargo => ({
    ...plano,
    materias: plano.materias.filter(m => m.id !== materiaId),
    semanas: filtrarAtividades(plano, a => a.materiaId !== materiaId),
    ciclo: plano.ciclo.filter(e => e.materiaId !== materiaId),
});

export const removerAssunto = (plano: PlanoCargo, assuntoId: string): PlanoCargo => ({
    ...plano,
    materias: plano.materias.map(m => ({ ...m, assuntos: m.assuntos.filter(a => a.id !== assuntoId) })),
    semanas: filtrarAtividades(plano, a => a.assuntoId !== assuntoId),
});

/** Quantas atividades da semana e etapas do ciclo usam a matéria ou o assunto. */
export const contarUsos = (plano: PlanoCargo, id: string): number =>
    plano.semanas.reduce(
        (total, semana) =>
            total + DIAS.reduce((n, dia) => n + semana[dia].filter(a => a.materiaId === id || a.assuntoId === id).length, 0),
        0
    ) + plano.ciclo.filter(e => e.materiaId === id).length;

/** Troca o item de lugar com o vizinho. Fora dos limites, devolve a mesma lista. */
export const mover = <T>(lista: T[], indice: number, passo: 1 | -1): T[] => {
    const destino = indice + passo;
    if (!(indice in lista) || !(destino in lista)) return lista;
    const nova = [...lista];
    [nova[indice], nova[destino]] = [nova[destino], nova[indice]];
    return nova;
};

export const duplicarSemana = (semana: SemanaPlano): SemanaPlano =>
    porDia(dia => semana[dia].map(a => ({ ...a, id: novoId() })));

/**
 * Grava a atividade no dia escolhido. Se ela já existe, atualiza no lugar;
 * se mudou de dia, sai do antigo e entra no fim do novo.
 */
export const salvarAtividade = (
    semana: SemanaPlano,
    dia: DiaSemana,
    dados: Omit<AtividadePlano, 'id'> & { id?: string }
): SemanaPlano => {
    const atividade: AtividadePlano = { ...dados, id: dados.id ?? novoId() };
    return porDia(d => {
        const existe = semana[d].some(a => a.id === atividade.id);
        if (d !== dia) return existe ? semana[d].filter(a => a.id !== atividade.id) : semana[d];
        return existe ? semana[d].map(a => (a.id === atividade.id ? atividade : a)) : [...semana[d], atividade];
    });
};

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

export const novaEtapa = (materiaId: string, minutos: number): EtapaCiclo => ({ id: novoId(), materiaId, minutos });

export const somarMinutos = (itens: { minutos: number }[]): number => itens.reduce((t, i) => t + i.minutos, 0);

/** 90 → "1h30", 60 → "1h", 45 → "45 min" */
export const formatarMinutos = (minutos: number): string => {
    const horas = Math.floor(minutos / 60);
    const resto = minutos % 60;
    if (horas === 0) return `${resto} min`;
    return resto === 0 ? `${horas}h` : `${horas}h${String(resto).padStart(2, '0')}`;
};
