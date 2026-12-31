import { create } from 'zustand';
import { supabase } from '../services/supabaseClient';
import { countFlashcardsCreatedThisMonth } from '../services/statsService';
import { PAGAMENTO_ATIVO } from '../src/config/pagamento';

type PlanType = 'free' | 'pro' | 'premium';

interface SubscriptionState {
  planType: PlanType;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  stripeCustomerId: string | null;
  loading: boolean;
  flashcardsCreatedThisMonth: number;
  fetchSubscription: () => Promise<void>;
  startTrial: (planType: 'pro') => Promise<void>;
  canCreateEdital: (currentCount: number) => boolean;
  getMaxEditais: () => number;
  canCreateCiclo: (currentCount: number) => boolean;
  getMaxCiclos: () => number;
  canCreateFlashcard: (count?: number) => boolean;
  getMaxFlashcardsPerMonth: () => number;
  incrementFlashcardCount: (amount?: number) => void;
  canAccessPlanning: () => boolean;
  canAccessTimer: () => boolean;
  hasActiveSubscription: () => boolean;
  isTrialActive: () => boolean;
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  planType: PAGAMENTO_ATIVO ? 'free' : 'premium',
  trialEndsAt: null,
  subscriptionEndsAt: null,
  stripeCustomerId: null,
  loading: false,
  flashcardsCreatedThisMonth: 0,

  fetchSubscription: async () => {
    set({ loading: true });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        set({ loading: false });
        return;
      }

      const [profileResult, flashcardsCount] = await Promise.all([
        supabase
          .from('profiles')
          .select('plan_type, trial_ends_at, subscription_ends_at, stripe_customer_id')
          .eq('user_id', user.id)
          .single(),
        countFlashcardsCreatedThisMonth(user.id)
      ]);

      const { data: profileData, error } = profileResult;
      const profile = profileData as any;

      if (error || !profile) {
        console.error('Erro ao buscar dados de assinatura:', error);
        set({ loading: false });
        return;
      }

      set({
        ...(PAGAMENTO_ATIVO
          ? {
              planType: (profile?.plan_type ?? 'free') as PlanType,
              trialEndsAt: profile?.trial_ends_at ?? null,
              subscriptionEndsAt: profile?.subscription_ends_at ?? null,
              stripeCustomerId: profile?.stripe_customer_id ?? null,
            }
          : {}),
        flashcardsCreatedThisMonth: flashcardsCount,
        loading: false,
      });
    } catch (error) {
      console.error('Erro ao buscar assinatura:', error);
      set({ loading: false });
    }
  },

  startTrial: async (planType: 'pro') => {
    set({ loading: true });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('Usuário não autenticado');
      }

      // Verificar se já tem trial ativo
      const state = get();
      if (state.isTrialActive()) {
        throw new Error('Você já possui um teste grátis ativo!');
      }

      // Calcular data de término do trial (3 dias a partir de agora)
      const trialEndsAt = new Date();
      trialEndsAt.setDate(trialEndsAt.getDate() + 3);
      const trialEndsAtISO = trialEndsAt.toISOString();

      // Atualizar perfil com o plano e data de término do trial
      const { error } = await supabase
        .from('profiles')
        // @ts-ignore
        .update({
          plan_type: planType,
          trial_ends_at: trialEndsAtISO,
        })
        .eq('user_id', user.id);

      if (error) {
        throw error;
      }

      // Atualizar o estado local
      set({
        planType,
        trialEndsAt: trialEndsAtISO,
        loading: false,
      });

      return;
    } catch (error: any) {
      console.error('Erro ao iniciar trial:', error);
      set({ loading: false });
      throw error;
    }
  },

  canCreateEdital: (currentCount: number) => {
    const state = get();
    const isActive = state.hasActiveSubscription() || state.isTrialActive();

    if (state.planType === 'premium' && isActive) return true;
    if (state.planType === 'pro' && isActive) return currentCount < 3;

    return currentCount < 1;
  },

  getMaxEditais: () => {
    const state = get();
    const isActive = state.hasActiveSubscription() || state.isTrialActive();

    if (state.planType === 'premium' && isActive) return -1;
    if (state.planType === 'pro' && isActive) return 3;

    return 1;
  },

  hasActiveSubscription: () => {
    const state = get();

    if (state.planType === 'free') {
      return false;
    }

    // Se não tiver data de término, mas o plano não for free, assume ativo (ex: vitalício ou erro de sync)
    if (!state.subscriptionEndsAt) {
      return true;
    }

    const now = new Date();
    const endsAt = new Date(state.subscriptionEndsAt);
    // Adiciona uma tolerância de 1 dia para evitar bloqueios por fuso horário
    endsAt.setDate(endsAt.getDate() + 1);

    return endsAt > now;
  },

  isTrialActive: () => {
    const state = get();

    if (!state.trialEndsAt) {
      return false;
    }

    const now = new Date();
    const endsAt = new Date(state.trialEndsAt);
    return endsAt > now;
  },

  canCreateCiclo: (currentCount: number) => {
    const state = get();
    const isActive = state.hasActiveSubscription() || state.isTrialActive();

    if (state.planType === 'premium' && isActive) return true;
    if (state.planType === 'pro' && isActive) return currentCount < 3;

    return currentCount < 1;
  },

  getMaxCiclos: () => {
    const state = get();
    const isActive = state.hasActiveSubscription() || state.isTrialActive();

    if (state.planType === 'premium' && isActive) return -1;
    if (state.planType === 'pro' && isActive) return 3;

    return 1;
  },

  canCreateFlashcard: (count = 1) => {
    const state = get();
    const isActive = state.hasActiveSubscription() || state.isTrialActive();
    const current = state.flashcardsCreatedThisMonth;

    if (state.planType === 'premium' && isActive) {
      return (current + count) <= 2000;
    }
    if (state.planType === 'pro' && isActive) {
      return (current + count) <= 500;
    }

    // Free limits (default)
    return (current + count) <= 50;
  },

  getMaxFlashcardsPerMonth: () => {
    const state = get();
    const isActive = state.hasActiveSubscription() || state.isTrialActive();

    if (state.planType === 'premium' && isActive) return 2000;
    if (state.planType === 'pro' && isActive) return 500;
    return 50; // Free
  },

  incrementFlashcardCount: (amount = 1) => {
    set(state => ({ flashcardsCreatedThisMonth: state.flashcardsCreatedThisMonth + amount }));
  },

  canAccessPlanning: () => {
    const state = get();
    const isActive = state.hasActiveSubscription() || state.isTrialActive();

    // A trilha é exclusiva do Premium
    return state.planType === 'premium' && isActive;
  },

  canAccessTimer: () => {
    // Timer disponível para todos os planos
    return true;
  },
}));
