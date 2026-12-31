import { expect, it } from 'vitest';
import type { MetaDiaria } from '../../../utils/metasDiarias';
import type { AtividadeCiclo } from '../../../utils/motorCiclo';
import { montarSemana, resumirSemana } from '../../../utils/semana';

const meta = (extra: Partial<MetaDiaria>) => ({ status: 'pendente', minutos: 30, ...extra }) as MetaDiaria;

it('resumirSemana separa o que foi feito do que falta', () => {
    const metas = [
        meta({ status: 'concluida', data_planejada: '2026-12-30', data_conclusao: '2026-12-29' }),
        meta({ status: 'concluida', data_planejada: '2026-12-31', data_conclusao: '2026-12-31' }),
        meta({ data_planejada: '2026-12-31' }),
        meta({ data_planejada: '2027-01-04' }),
        meta({ status: 'cancelada', data_planejada: '2026-12-31' }),
    ];
    const proximas = [{ data: '2027-01-01', minutos: 60 }] as AtividadeCiclo[];
    const semana = resumirSemana(metas, proximas, [{ data_estudo: '2026-12-29T00:00:00', tempo_estudado: 3000 }], '2026-12-28');
    expect(semana.map(d => [d.iso, d.feitas, d.faltam, d.estudado, d.planejado])).toEqual([
        ['2026-12-28', 0, 0, 0, 0], ['2026-12-29', 1, 0, 50, 30], ['2026-12-30', 0, 0, 0, 0], ['2026-12-31', 1, 1, 0, 60],
        ['2027-01-01', 0, 1, 0, 60], ['2027-01-02', 0, 0, 0, 0], ['2027-01-03', 0, 0, 0, 0],
    ]);
});

it('montarSemana põe cada atividade no dia dela, feitas primeiro', () => {
    const metas = [
        meta({ id: 'b', data_original: '2026-12-31', data_planejada: '2026-12-31', ordem: 0 }),
        meta({ id: 'a', status: 'concluida', data_original: '2026-12-31', data_planejada: '2026-12-30', data_conclusao: '2026-12-31', ordem: 1 }),
        meta({ id: 'c', status: 'cancelada', data_original: '2026-12-31', data_planejada: '2026-12-31', ordem: 2 }),
    ];
    const proximas = [{ data: '2027-01-01', topicoId: 't', minutos: 60 }] as AtividadeCiclo[];
    const semana = montarSemana(metas, proximas, '2026-12-28');
    expect(semana.map(d => d.itens.map(i => i.id))).toEqual([[], [], [], ['a', 'b'], ['ciclo-t'], [], []]);
    expect(semana[3].minutos).toBe(60);
});
