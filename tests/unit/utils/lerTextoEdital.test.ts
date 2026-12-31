import { describe, expect, it } from 'vitest';
import { lerTextoEdital } from '../../../utils/lerTextoEdital';

describe('lerTextoEdital', () => {
    it('separa matérias por linha em branco', () => {
        expect(lerTextoEdital('\nHistória do Brasil:\r\n Colônia \r\nImpério\r\n  \r\n\r\nDidática\r\nAvaliação\r\n')).toEqual([
            { nome: 'História do Brasil', topicos: ['Colônia', 'Império'] },
            { nome: 'Didática', topicos: ['Avaliação'] },
        ]);
    });

    it('aceita matéria sem assuntos e texto vazio', () => {
        expect(lerTextoEdital('Português')).toEqual([{ nome: 'Português', topicos: [] }]);
        expect(lerTextoEdital(' \n\n ')).toEqual([]);
    });
});
