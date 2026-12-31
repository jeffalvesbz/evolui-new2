import { expect, it } from 'vitest';
import { normalizarLink } from '../../../utils/links';

it('normalizarLink aceita só sites', () => {
    expect(normalizarLink(' tecconcursos.com.br/caderno/1 ')).toBe('https://tecconcursos.com.br/caderno/1');
    expect(normalizarLink('http://a.com/x?y=1#z')).toBe('http://a.com/x?y=1#z');
    for (const ruim of ['', 'caderno do tec', 'caderno', 'javascript:alert(1)', 'JavaScript:alert(1)//a.com', 'data:text/html,x', 'ftp://a.com'])
        expect(normalizarLink(ruim)).toBeNull();
});
