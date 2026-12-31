import { describe, expect, it } from 'vitest';
import type { Disciplina, SessaoEstudo } from '../../../types';
import { addDaysISO } from '../../../utils/dateUtils';
import { DIAS, type MetaDiaria, type MinutosPorDia } from '../../../utils/metasDiarias';
import { preverTermino, simularTermino } from '../../../utils/previsao';

// 2026-03-16 é uma segunda-feira
const SEG = '2026-03-16';
const horas = (m: Partial<MinutosPorDia> = {}): MinutosPorDia =>
    ({ seg: 60, ter: 60, qua: 60, qui: 60, sex: 60, sab: 0, dom: 0, ...m });
const materia = (abertos: number, concluidos = 0, extra: Partial<Disciplina> = {}) => ({
    id: 'd', nome: 'Direito', progresso: 0, anotacoes: '', studyPlanId: 'p',
    topicos: [
        ...Array.from({ length: abertos }, (_, i) => ({ id: `a${i}`, titulo: `a${i}`, concluido: false })),
        ...Array.from({ length: concluidos }, (_, i) => ({ id: `c${i}`, titulo: `c${i}`, concluido: true })),
    ],
    ...extra,
}) as Disciplina;
const sessao = (topico: string, dia: string, minutos: number) =>
    ({ id: `${topico}-${dia}`, topico_id: topico, data_estudo: dia, tempo_estudado: minutos * 60 }) as SessaoEstudo;
const pendente = (topico: string | null, minutos: number, status = 'pendente') => ({ topico_id: topico, minutos, status }) as MetaDiaria;
const prever = (p: Partial<Parameters<typeof preverTermino>[0]> = {}) =>
    preverTermino({ disciplinas: [materia(5)], sessoes: [], metas: [], minutosPorDia: horas(), prova: null, hoje: SEG, ...p });

describe('preverTermino', () => {
    it('sem assuntos ou sem minutos não há previsão', () => {
        expect(prever({ disciplinas: [] })).toBeNull();
        expect(prever({ minutosPorDia: null })).toBeNull();
        expect(prever({ minutosPorDia: horas({ seg: 0, ter: 0, qua: 0, qui: 0, sex: 0 }) })).toBeNull();
        expect(prever({ disciplinas: [materia(5, 0, { is_deck_only: true })] })).toBeNull();
    });

    it('usa 1h por assunto, começa hoje e pula os dias de folga', () => {
        expect(prever()).toMatchObject({ termino: '2026-03-20', faltam: 5, minutosRestantes: 300, ritmoReal: false, mediaPropria: false });
        expect(prever({ disciplinas: [materia(6)] })!.termino).toBe('2026-03-23');
    });

    it('desconta o que já foi estudado hoje dos minutos de hoje', () => {
        // a0 já teve 60 min: conta só o mínimo de 15
        const r = prever({ sessoes: [sessao('a0', SEG, 60)] })!;
        expect(r.minutosRestantes).toBe(255);
        expect(r.termino).toBe('2026-03-23');
    });

    it('usa a média própria com 3 assuntos terminados e ignora os sem tempo', () => {
        const sessoes = [sessao('c0', '2026-03-10', 60), sessao('c0', '2026-03-11', 60), sessao('c1', '2026-03-12', 90), sessao('c2', '2026-03-13', 90)];
        expect(prever({ disciplinas: [materia(2, 4)], sessoes })).toMatchObject({ mediaPropria: true, minutosPorAssunto: 100, minutosRestantes: 200 });
        expect(prever({ disciplinas: [materia(2, 4)], sessoes: sessoes.slice(0, 3) })!.mediaPropria).toBe(false);
    });

    it('conta a fila: o maior entre metas e média, e as metas de outros assuntos', () => {
        const metas = [pendente('a0', 60), pendente('a0', 60), pendente('a1', 30), pendente('c0', 45), pendente(null, 15), pendente('a2', 500, 'concluida')];
        expect(prever({ disciplinas: [materia(3, 1)], metas })!.minutosRestantes).toBe(120 + 60 + 60 + 45 + 15);
    });

    it('com duas semanas de histórico usa o ritmo real, sem contar hoje', () => {
        const dias = (n: number) => Array.from({ length: n }, (_, i) => sessao('x', addDaysISO(SEG, -1 - i), i % 7 === 0 ? 150 : 0));
        expect(prever({ sessoes: dias(13) })!.ritmoReal).toBe(false);
        // 150 min por semana: metade do plano, então leva o dobro do tempo
        const r = prever({ sessoes: [...dias(28), sessao('y', SEG, 0)] })!;
        expect(r).toMatchObject({ ritmoReal: true, ritmoSemanal: 150, planoSemanal: 300, termino: '2026-03-27', terminoPeloPlano: '2026-03-20' });
    });

    it('os dias de pausa não derrubam o ritmo', () => {
        // 60 min por dia, com 20 dias parados até ontem
        const sessoes = Array.from({ length: 40 }, (_, i) => sessao('x', addDaysISO(SEG, -21 - i), 60));
        expect(prever({ sessoes })!.ritmoSemanal).toBe(120);
        const inicio = addDaysISO(SEG, -20);
        expect(prever({ sessoes, pausas: [{ inicio, fim: SEG }] })!.ritmoSemanal).toBe(420);
        expect(prever({ sessoes, pausas: [{ inicio, fim: null }] })!.ritmoSemanal).toBe(420);
    });

    it('terminar no dia da prova já é tarde', () => {
        expect(prever({ prova: '2026-03-20' })!.atrasado).toBe(true);
        expect(prever({ prova: '2026-03-21' })).toMatchObject({ atrasado: false, sugestao: null });
        expect(prever({ prova: '2026-03-01' })).toMatchObject({ atrasado: false, sugestao: null });
    });

    it('não sugere mais horas quando cumprir o plano já basta', () => {
        const sessoes = Array.from({ length: 28 }, (_, i) => sessao('x', addDaysISO(SEG, -1 - i), i % 7 === 0 ? 30 : 0));
        expect(prever({ sessoes, prova: '2026-04-01' })).toMatchObject({ atrasado: true, sugestao: null, terminoPeloPlano: '2026-03-20' });
    });

    it('a sugestão mantém as folgas e termina antes da prova', () => {
        for (const abertos of [8, 23, 40, 77]) {
            for (const prova of ['2026-03-25', '2026-04-10', '2026-05-01']) {
                const base = { disciplinas: [materia(abertos)], prova, minutosPorDia: horas({ ter: 45, sab: 100 }) };
                const { sugestao } = prever(base)!;
                if (!sugestao) continue;
                expect(sugestao.dom).toBe(0);
                expect(DIAS.every(d => sugestao[d] % 5 === 0 && sugestao[d] <= 720)).toBe(true);
                expect(prever({ ...base, minutosPorDia: sugestao })!.atrasado).toBe(false);
            }
        }
        expect(prever({ disciplinas: [materia(10)], prova: '2026-03-21' })!.sugestao).toMatchObject({ seg: 150, sab: 0 });
    });

    it('sem saída razoável não inventa sugestão', () => {
        expect(prever({ disciplinas: [materia(200)], prova: '2026-03-20' })).toMatchObject({ atrasado: true, sugestao: null });
        expect(prever({ disciplinas: [materia(3000)], prova: '2026-12-01' })).toMatchObject({ termino: null, atrasado: true });
    });

    it('plano todo concluído', () => {
        expect(prever({ disciplinas: [materia(0, 4)], prova: '2026-03-17' })).toMatchObject({ faltam: 0, minutosRestantes: 0, atrasado: false });
    });
});

describe('simularTermino', () => {
    const base = { sessoes: [], metas: [], prova: null, hoje: SEG };
    const simular = (assuntos: number, alvo: string, minutosPorDia = horas()) =>
        simularTermino({ ...base, disciplinas: [materia(assuntos)], minutosPorDia }, alvo);

    it('não mexe em nada quando as horas já bastam', () => {
        expect(simular(5, '2026-03-20')).toMatchObject({ jaBasta: true, termino: '2026-03-20', minutosPorDia: horas() });
    });

    it('soma meia hora por vez, primeiro só nos dias de estudo', () => {
        // 7h30 em 5 dias
        expect(simular(7, '2026-03-20')).toMatchObject({ jaBasta: false, impossivel: false, usaFolgas: false, termino: '2026-03-20', minutosPorDia: horas({ seg: 90, ter: 90, qua: 90, qui: 90, sex: 90 }) });
    });

    it('usa as folgas só quando os dias de estudo não bastam', () => {
        const r = simular(70, '2026-03-22')!;
        expect(r).toMatchObject({ usaFolgas: true, impossivel: false });
        expect(r.minutosPorDia).toMatchObject({ seg: 720, sab: r.minutosPorDia.dom });
    });

    it('avisa a menor data possível quando nem 12h por dia bastam', () => {
        expect(simular(100, '2026-03-20')).toMatchObject({ impossivel: true, termino: '2026-03-24' });
    });

    it('os dias de pausa não contam', () => {
        const r = simularTermino({ ...base, disciplinas: [materia(3)], minutosPorDia: horas(), pausas: [{ inicio: '2026-03-17', fim: '2026-03-19' }] }, '2026-03-20');
        expect(r).toMatchObject({ jaBasta: true, termino: '2026-03-20' });
    });
});
