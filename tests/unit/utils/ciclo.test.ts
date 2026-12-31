import { describe, expect, it } from 'vitest';
import { posicaoAposEdicao } from '../../../utils/ciclo';

const lista = (ids: string) => ids.split('').map(id => ({ id }));

describe('posicaoAposEdicao', () => {
    it('segue a próxima etapa para onde ela for', () => {
        expect(posicaoAposEdicao(lista('abcd'), 2, lista('cabd'))).toBe(0);
        expect(posicaoAposEdicao(lista('abcd'), 1, lista('xabcd'))).toBe(2);
    });
    it('se ela saiu, vale a seguinte que ficou, dando a volta', () => {
        expect(posicaoAposEdicao(lista('abcd'), 1, lista('acd'))).toBe(1);
        expect(posicaoAposEdicao(lista('abcd'), 3, lista('bc'))).toBe(0);
        expect(posicaoAposEdicao(lista('ab'), 1, lista('xy'))).toBe(0);
        expect(posicaoAposEdicao([], 0, lista('a'))).toBe(0);
    });
});
