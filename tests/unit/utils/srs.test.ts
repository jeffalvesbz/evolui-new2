import { describe, expect, it } from 'vitest';
import { calculateNextReview } from '../../../services/srsService';
import type { Flashcard } from '../../../types';

const card = (interval: number) => ({ id: '1', pergunta: 'a', resposta: 'b', interval, easeFactor: 2.5, dueDate: '' }) as unknown as Flashcard;
const diasAte = (iso?: string) => Math.round((Date.parse(iso!) - new Date().setHours(0, 0, 0, 0)) / 864e5);

describe('próxima revisão do flashcard', () => {
    it('acertando, passa por 1 dia, 6 dias e depois cresce', () => {
        const passos = [0, 1, 6].map(i => calculateNextReview(card(i), 4));
        expect(passos.map(p => p.interval)).toEqual([1, 6, 15]);
        expect(passos.map(p => diasAte(p.dueDate))).toEqual([1, 6, 15]);
    });
    it('errando, volta amanhã e recomeça a contagem', () => {
        const erro = calculateNextReview(card(15), 0);
        expect([erro.interval, diasAte(erro.dueDate)]).toEqual([0, 1]);
        expect(calculateNextReview({ ...card(15), ...erro } as Flashcard, 4).interval).toBe(1);
    });
});
