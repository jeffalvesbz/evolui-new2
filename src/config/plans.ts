export interface Plan {
    name: string;
    monthlyPrice: number;
    yearlyPrice: number;
    features: string[];
    cta: string;
    ctaStyle: 'outline' | 'solid';
    tag?: string;
    color: string;
    isPro?: boolean;
    isPremium?: boolean;
}

export const plans: Plan[] = [
    {
        name: 'Pro',
        monthlyPrice: 29.90,
        yearlyPrice: 251.16,
        features: [
            '3 Editais e Planos',
            '5 correções de redação por mês',
            '30 questões com IA por dia',
            '500 flashcards por mês',
            'Decks Flashcards Prontos',
            'Estatísticas Avançadas'
        ],
        cta: 'Começar Agora',
        ctaStyle: 'solid',
        tag: 'Mais Popular',
        color: '',
        isPro: true
    },
    {
        name: 'Premium',
        monthlyPrice: 49.90,
        yearlyPrice: 419.16,
        features: [
            'Editais e Ciclos sem limite',
            '15 correções de redação por mês',
            '100 questões com IA por dia',
            '2000 flashcards por mês',
            'Trilha semanal com IA e metas do dia',
            'OCR de Redação Manuscrita',
            'Suporte Prioritário 24/7'
        ],
        cta: 'Fazer Upgrade',
        ctaStyle: 'outline',
        tag: 'Completo',
        color: '',
        isPremium: true
    }
];
