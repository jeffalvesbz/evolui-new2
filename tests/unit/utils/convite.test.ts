import { expect, it } from 'vitest';
import { formatarCodigo, gerarCodigo, limparCodigo } from '../../../utils/convite';

it('código gerado volta igual depois de formatado e digitado', () => {
    for (let i = 0; i < 200; i++) {
        const codigo = gerarCodigo();
        expect(codigo).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
        expect(limparCodigo(` ${formatarCodigo(codigo).toLowerCase()} `)).toBe(codigo);
    }
    expect(formatarCodigo('ABCDEFGH')).toBe('ABCD-EFGH');
});
