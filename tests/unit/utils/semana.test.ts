import { expect, it } from 'vitest';
import type { MetaDiaria } from '../../../utils/metasDiarias';
import type { AtividadeCiclo } from '../../../utils/motorCiclo';
import { resumirSemana } from '../../../utils/semana';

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
    const semana = resumirSemana(metas, proximas, [{ data_estudo: '2026-12-29T00:00:00', tempo_estudado: 3000 }], '2026-12-31');
    expect(semana.map(d => [d.iso, d.feitas, d.faltam, d.minutos])).toEqual([
        ['2026-12-28', 0, 0, 0], ['2026-12-29', 1, 0, 50], ['2026-12-30', 0, 0, 0], ['2026-12-31', 1, 1, 60],
        ['2027-01-01', 0, 1, 60], ['2027-01-02', 0, 0, 0], ['2027-01-03', 0, 0, 0],
    ]);
});
