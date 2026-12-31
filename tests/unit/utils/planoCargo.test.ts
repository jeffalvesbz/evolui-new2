import { describe, expect, it } from 'vitest';
import {
    colarCadernos, contarUsos, duplicarSemana, formatarMinutos, lerLista, lerPlano, mover, novaEtapa, novaMateria, planoVazio,
    removerAssunto, removerMateria, salvarAtividade, semanaVazia, type PlanoCargo,
} from '../../../utils/planoCargo';

const montar = () => {
    const historia = novaMateria('História', ['Brasil Colônia', 'Brasil Império']);
    const didatica = novaMateria('Didática', ['Avaliação']);
    let semana = semanaVazia();
    semana = salvarAtividade(semana, 'seg', { materiaId: historia.id, assuntoId: historia.assuntos[0].id, modalidade: 'teoria', minutos: 60 });
    semana = salvarAtividade(semana, 'seg', { materiaId: didatica.id, assuntoId: null, modalidade: 'questao', minutos: 30 });
    semana = salvarAtividade(semana, 'qua', { materiaId: historia.id, assuntoId: null, modalidade: 'revisao', minutos: 45 });
    const plano: PlanoCargo = {
        ...planoVazio(),
        materias: [historia, didatica],
        semanas: [semana, duplicarSemana(semana)],
        ciclo: [novaEtapa(historia.id, 60), novaEtapa(didatica.id, 30), novaEtapa(historia.id, 60)],
    };
    return { historia, didatica, plano };
};

describe('lerPlano', () => {
    it('completa um cargo recém-criado', () => {
        expect(lerPlano({})).toEqual(planoVazio());
        expect(lerPlano(null)).toEqual(planoVazio());
    });

    it('volta igual depois de passar por JSON', () => {
        const { plano } = montar();
        expect(lerPlano(JSON.parse(JSON.stringify(plano)))).toEqual(plano);
    });
});

describe('cadernos', () => {
    const { assuntos } = novaMateria('História', ['A', 'B', 'C', 'D']);

    it('cola uma coluna de links a partir do assunto escolhido', () => {
        const r = colarCadernos(assuntos, 1, 'tec.com/1\r\n\r\nhttps://tec.com/3\r\n');
        expect(r.assuntos.map(a => a.caderno)).toEqual([undefined, 'https://tec.com/1', undefined, 'https://tec.com/3']);
        expect([r.colados, r.ignorados]).toEqual([2, 0]);
    });
    it('conta o que não é link e o que passa do último assunto', () => {
        const r = colarCadernos(assuntos, 2, 'javascript:alert(1)\ntec.com/4\ntec.com/5');
        expect(r.assuntos.map(a => a.caderno)).toEqual([undefined, undefined, undefined, 'https://tec.com/4']);
        expect([r.colados, r.ignorados]).toEqual([1, 2]);
    });
    it('a dica padrão sobrevive à leitura do banco', () => {
        expect(lerPlano({ dicaCaderno: 'Modo aleatório' }).dicaCaderno).toBe('Modo aleatório');
    });
});

describe('lerLista', () => {
    it('lê um por linha, limpa marcadores e ignora vazios e repetidos', () => {
        expect(lerLista('- Crase\n\n•  Regência   verbal\ncrase\nConcordância', [{ nome: 'concordância' }]))
            .toEqual(['Crase', 'Regência verbal']);
    });

    it('mantém a numeração do edital', () => {
        expect(lerLista('1.2 Brasil Colônia\n-10 graus')).toEqual(['1.2 Brasil Colônia', '-10 graus']);
    });
});

describe('remover', () => {
    it('tira a matéria de todas as semanas e do ciclo', () => {
        const { historia, didatica, plano } = montar();
        expect(contarUsos(plano, historia.id)).toBe(6);
        const r = removerMateria(plano, historia.id);
        expect(r.materias).toEqual([didatica]);
        expect(contarUsos(r, historia.id)).toBe(0);
        expect(contarUsos(r, didatica.id)).toBe(3);
        expect(plano.materias).toHaveLength(2);
    });

    it('tira só o assunto e mantém o resto da matéria', () => {
        const { historia, plano } = montar();
        const assunto = historia.assuntos[0].id;
        expect(contarUsos(plano, assunto)).toBe(2);
        const r = removerAssunto(plano, assunto);
        expect(contarUsos(r, assunto)).toBe(0);
        expect(r.materias[0].assuntos.map(a => a.nome)).toEqual(['Brasil Império']);
        expect(contarUsos(r, historia.id)).toBe(4);
    });
});

describe('semana', () => {
    it('edita no lugar e muda de dia sem duplicar', () => {
        const { plano } = montar();
        const [primeira, segunda] = plano.semanas[0].seg;
        const editada = salvarAtividade(plano.semanas[0], 'seg', { ...primeira, minutos: 90 });
        expect(editada.seg.map(a => [a.id, a.minutos])).toEqual([[primeira.id, 90], [segunda.id, 30]]);
        const movida = salvarAtividade(editada, 'qua', { ...primeira, minutos: 90 });
        expect(movida.seg.map(a => a.id)).toEqual([segunda.id]);
        expect(movida.qua.at(-1)!.id).toBe(primeira.id);
    });

    it('duplica com ids novos', () => {
        const { plano } = montar();
        const ids = plano.semanas.flatMap(s => Object.values(s).flat().map(a => a.id));
        expect(new Set(ids).size).toBe(6);
    });
});

it('mover respeita os limites', () => {
    const lista = ['a', 'b', 'c'];
    expect(mover(lista, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(mover(lista, 0, -1)).toBe(lista);
    expect(mover(lista, 2, 1)).toBe(lista);
});

it('formatarMinutos', () => {
    expect([45, 60, 65, 0].map(formatarMinutos)).toEqual(['45 min', '1h', '1h05', '0 min']);
});
