import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2Icon, ChevronDownIcon, TrophyIcon, StarIcon, LockIcon, ZapIcon, XIcon, CrownIcon, RefreshCwIcon, ArrowRightIcon, ShieldCheckIcon } from './icons';
import { toast } from './Sonner';
import { Button } from './ui/Button';
import { useNavigate } from 'react-router-dom';
import { createCheckoutSession, createPortalSession } from '../services/stripeService';
import { supabase } from '../services/supabaseClient';
import { plans, Plan } from '../src/config/plans';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';

type BillingPeriod = 'monthly' | 'yearly';

interface FAQItem {
    question: string;
    answer: string;
}

const faqData: FAQItem[] = [
    {
        question: 'Qual a política de reembolso?',
        answer: 'De acordo com o Código de Defesa do Consumidor (Art. 49), você tem 7 dias para desistir da compra e receber reembolso integral, sem necessidade de justificativa. Basta entrar em contato pelo email suporte@meueleva.com.'
    },
    {
        question: 'Preciso informar cartão de crédito?',
        answer: 'Sim, para iniciar sua assinatura. Lembre-se: você tem 7 dias de garantia para solicitar reembolso caso não fique satisfeito.'
    },
    {
        question: 'Posso cancelar a qualquer momento?',
        answer: 'Sim! Cancele através das configurações ou do portal do cliente. O cancelamento é efetivado no final do período pago.'
    },
    {
        question: 'Qual a diferença entre Pro e Premium?',
        answer: 'Pro tem limites (3 editais, 5 correções/mês, 30 questões IA/dia). Premium oferece editais ilimitados, 15 correções/mês, 100 questões IA/dia, OCR de redação manuscrita e suporte prioritário 24/7.'
    },
    {
        question: 'O desconto de 30% no plano anual é permanente?',
        answer: 'Sim! O desconto é aplicado automaticamente no plano anual e se mantém em todas as renovações.'
    },
    {
        question: 'Como funciona a garantia de 7 dias?',
        answer: 'Se por qualquer motivo você não ficar satisfeito nos primeiros 7 dias, devolvemos 100% do seu dinheiro. Sem perguntas, sem burocracia.'
    }
];

const comparisonData = [
    { feature: 'Editais e Planos', free: '1', pro: '3', premium: 'Sem limite' },
    { feature: 'Ciclos de Estudos', free: '1', pro: '3', premium: 'Sem limite' },
    { feature: 'Correções IA/mês', free: '0', pro: '5', premium: '15' },
    { feature: 'Questões IA/dia', free: '0', pro: '30', premium: '100' },
    { feature: 'Flashcards/mês', free: '50', pro: '500', premium: '2000' },
    { feature: 'OCR Redação', free: 'Não', pro: 'Não', premium: 'Sim' },
    { feature: 'Suporte Prioritário', free: 'Não', pro: 'Não', premium: 'Sim' },
];

const PaymentPageStripe: React.FC = () => {
    const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('yearly');
    const [startingTrial, setStartingTrial] = useState<string | null>(null);
    const [openFAQIndex, setOpenFAQIndex] = useState<number | null>(null);
    const [openingPortal, setOpeningPortal] = useState(false);
    const navigate = useNavigate();

    const {
        planType,
        hasActiveSubscription,
        isTrialActive,
        fetchSubscription,
        subscriptionEndsAt
    } = useSubscriptionStore();

    useEffect(() => {
        fetchSubscription();
    }, [fetchSubscription]);

    const currentPlanIsActive = hasActiveSubscription() || isTrialActive();
    const isPro = planType === 'pro' && currentPlanIsActive;
    const isPremium = planType === 'premium' && currentPlanIsActive;

    const formatPrice = (price: number) => {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL',
            minimumFractionDigits: 2
        }).format(price);
    };

    const handleStartTrial = async (planName: string) => {
        const planType = planName.toLowerCase() === 'premium' ? 'premium' : 'pro';
        setStartingTrial(planName);

        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                toast.error('Você precisa estar logado');
                navigate('/login');
                return;
            }
            await createCheckoutSession(planType, billingPeriod, user.id);
        } catch (error: any) {
            console.error('Erro:', error);
            toast.error('Erro ao processar pagamento');
            setStartingTrial(null);
        }
    };

    const handleOpenPortal = async () => {
        setOpeningPortal(true);
        try {
            await createPortalSession();
        } catch (error: any) {
            console.error('Erro:', error);
            toast.error('Erro ao abrir portal de gerenciamento');
            setOpeningPortal(false);
        }
    };

    const getButtonState = (planName: string): { disabled: boolean; text: string; variant: 'current' | 'upgrade' | 'downgrade' | 'available' } => {
        const targetPlan = planName.toLowerCase() as 'pro' | 'premium';

        if (!currentPlanIsActive) {
            return { disabled: false, text: 'Assinar', variant: 'available' };
        }

        if (planType === targetPlan) {
            return { disabled: true, text: 'Plano atual', variant: 'current' };
        }

        if (planType === 'premium' && targetPlan === 'pro') {
            return { disabled: true, text: 'Incluído no seu plano', variant: 'downgrade' };
        }

        if (planType === 'pro' && targetPlan === 'premium') {
            return { disabled: false, text: 'Mudar para este', variant: 'upgrade' };
        }

        return { disabled: false, text: 'Assinar', variant: 'available' };
    };

    const renderSubscriptionAlert = () => {
        if (!currentPlanIsActive) return null;

        const trialText = isTrialActive() ? ' (período de teste)' : '';
        const planLabel = planType === 'premium' ? 'Premium' : 'Pro';

        return (
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
                <div>
                    <h2 className="font-semibold">Seu plano é o {planLabel}{trialText}</h2>
                    <p className="text-sm text-muted-foreground">Troque o cartão, veja recibos ou cancele no portal de pagamento.</p>
                </div>
                <Button variant="outline" onClick={handleOpenPortal} loading={openingPortal}>Gerenciar assinatura</Button>
            </section>
        );
    };

    return (
        <div className="space-y-12">
            {/* Alert for existing subscribers */}
            {renderSubscriptionAlert()}

            <header className="flex flex-wrap items-end justify-between gap-5">
                <div>
                    <h1 className="text-3xl font-bold sm:text-4xl">Planos</h1>
                    <p className="mt-1.5 text-muted-foreground">Você tem 7 dias para desistir e receber o dinheiro de volta.</p>
                </div>
                <div role="group" aria-label="Cobrança" className="flex rounded-xl bg-muted p-1">
                    {(['monthly', 'yearly'] as const).map(periodo => (
                        <button
                            key={periodo}
                            type="button"
                            aria-pressed={billingPeriod === periodo}
                            onClick={() => setBillingPeriod(periodo)}
                            className={`h-10 rounded-lg px-4 text-[15px] transition-colors ${billingPeriod === periodo ? 'bg-card font-semibold' : 'text-muted-foreground'}`}
                        >
                            {periodo === 'monthly' ? 'Mensal' : 'Anual, 30% menos'}
                        </button>
                    ))}
                </div>
            </header>

            {/* Cards dos Planos */}
            <div className="grid gap-5 md:grid-cols-2">
                {plans.map((plan) => {
                    const price = billingPeriod === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice / 12;
                    const savings = billingPeriod === 'yearly' ? (plan.monthlyPrice * 12 - plan.yearlyPrice) : 0;
                    const totalYearly = billingPeriod === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice * 12;
                    const buttonState = getButtonState(plan.name);

                    return (
                        <div
                            key={plan.name}
                            data-plan={plan.name}
                            className={`relative rounded-3xl p-7 ${plan.isPro ? 'border border-border bg-card' : 'bg-mata text-mata-foreground'}`}
                        >
                            <div className="space-y-4">
                                <div>
                                    <h3 className="text-2xl font-bold mb-2">{plan.name}</h3>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-4xl font-bold">{formatPrice(price)}</span>
                                        <span className="text-base opacity-75">/mês</span>
                                    </div>
                                    {billingPeriod === 'yearly' && (
                                        <div className="mt-2 space-y-1">
                                            <p className="text-sm font-semibold">
                                                Economize {formatPrice(savings)}/ano
                                            </p>
                                            <p className="text-sm opacity-75">
                                                Total: {formatPrice(totalYearly)}/ano
                                            </p>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-2.5">
                                    {plan.features.map((feature) => (
                                        <div key={feature} className="flex items-center gap-2.5">
                                            <CheckCircle2Icon className={`h-5 w-5 shrink-0 ${plan.isPro ? 'text-primary' : 'text-marca'}`} />
                                            <span className="text-sm/90 font-medium">{feature}</span>
                                        </div>
                                    ))}
                                </div>

                                <Button
                                    fullWidth
                                    size="lg"
                                    variant={plan.isPro ? 'outline' : 'marca'}
                                    loading={startingTrial === plan.name}
                                    disabled={startingTrial !== null || buttonState.disabled}
                                    onClick={() => handleStartTrial(plan.name)}
                                >
                                    {buttonState.text}
                                </Button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Comparativo */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className=""
            >
                <h3 className="text-2xl font-semibold mb-5">Compare os planos</h3>
                <div className="overflow-x-auto rounded-xl border border-border backdrop-blur-sm">
                    <table className="w-full">
                        <thead className="bg-muted/30">
                            <tr>
                                <th className="px-4 py-3 text-left text-sm font-semibold text-foreground">Recurso</th>
                                <th className="px-4 py-3 text-center text-sm font-semibold text-muted-foreground">Grátis</th>
                                <th className={`px-4 py-3 text-center text-sm font-semibold ${isPro ? 'text-success' : 'text-primary'}`}>
                                    Pro {isPro && '(atual)'}
                                </th>
                                <th className={`px-4 py-3 text-center text-sm font-semibold ${isPremium ? 'text-success' : 'text-primary'}`}>
                                    Premium {isPremium && '(atual)'}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {comparisonData.map((row, idx) => (
                                <tr key={idx} className="hover:bg-muted/20 transition-colors">
                                    <td className="px-4 py-3 text-sm text-foreground">{row.feature}</td>
                                    <td className="px-4 py-3 text-center text-sm text-muted-foreground">{row.free}</td>
                                    <td className={`px-4 py-3 text-center text-sm font-semibold ${isPro ? 'text-success' : 'text-foreground'}`}>{row.pro}</td>
                                    <td className={`px-4 py-3 text-center text-sm font-bold ${isPremium ? 'text-success' : 'text-primary'}`}>{row.premium}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </motion.div>

            {/* FAQ */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
                className=""
            >
                <h3 className="text-2xl font-semibold mb-5">Dúvidas comuns</h3>
                <div className="space-y-3">
                    {faqData.map((faq, index) => {
                        const isOpen = openFAQIndex === index;
                        return (
                            <div key={index} className="rounded-xl border border-border bg-muted/10 overflow-hidden backdrop-blur-sm">
                                <button
                                    onClick={() => setOpenFAQIndex(isOpen ? null : index)}
                                    className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-muted/20 transition-colors"
                                >
                                    <span className="font-semibold text-foreground pr-4">{faq.question}</span>
                                    <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                                        <ChevronDownIcon className="w-5 h-5 text-muted-foreground" />
                                    </motion.div>
                                </button>
                                <AnimatePresence>
                                    {isOpen && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: 'auto', opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.2 }}
                                        >
                                            <div className="px-6 pb-4">
                                                <p className="text-sm text-muted-foreground">{faq.answer}</p>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        );
                    })}
                </div>
            </motion.div>

        </div>
    );
};

export default PaymentPageStripe;
