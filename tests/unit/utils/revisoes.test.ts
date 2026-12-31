import { describe, expect, it } from 'vitest';
import type { Revisao } from '../../../types';
import { agendaDeRevisoes, agruparRevisoes } from '../../../utils/revisoes';

const HOJE = '2027-01-10';
const r = (id: string, topico: string, data: string, status: Revisao['status'] = 'pendente'): Revisao => ({
    id, topico_id: topico, disciplinaId: 'd', conteudo: topico, data_prevista: data, status, origem: 'teorica', dificuldade: 'médio', studyPlanId: 'p',
});
const LISTA = [
    r('1', 'Crase', '2027-02-09T15:00:00Z'),
    r('2', 'Crase', '2027-01-08T15:00:00Z', 'atrasada'),
    r('3', 'LDB', '2027-01-12'),
    r('4', 'LDB', '2027-01-05', 'concluida'),
    r('5', 'Redes', '2027-01-10'),
];

describe('revisões', () => {
    it('mostra cada assunto uma vez, pela data mais próxima', () => {
        const { paraHoje, proximas } = agruparRevisoes(LISTA, HOJE);
        expect(paraHoje.map(a => [a.chave, a.dia])).toEqual([['Crase', '2027-01-08'], ['Redes', '2027-01-10']]);
        expect(paraHoje[0].revisoes.map(x => x.id)).toEqual(['2', '1']);
        expect(proximas.map(a => a.chave)).toEqual(['LDB']);
    });

    it('soma os atrasos no dia de hoje', () => {
        const agenda = agendaDeRevisoes(LISTA, HOJE, 3);
        expect(agenda).toEqual([{ dia: HOJE, total: 2 }, { dia: '2027-01-11', total: 0 }, { dia: '2027-01-12', total: 1 }]);
    });
});
