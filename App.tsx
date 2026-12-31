

import React, { useState, useEffect, lazy, Suspense } from 'react';
import { useNavigation } from './hooks/useNavigation';
import { AppRoutes } from './routes';

import { Theme } from './types';
import { useEstudosStore } from './stores/useEstudosStore';
import { Toaster, toast } from './components/Sonner';
import { useEditalStore } from './stores/useEditalStore';
import { useDisciplinasStore } from './stores/useDisciplinasStore';
import { useRevisoesStore } from './stores/useRevisoesStore';
import { useCadernoErrosStore } from './stores/useCadernoErrosStore';
import { useModalStore } from './stores/useModalStore';
import { useCiclosStore } from './stores/useCiclosStore';
import { useAuthStore } from './stores/useAuthStore';
import { useSubscriptionStore } from './stores/useSubscriptionStore';
import BotaoCronometro from './components/BotaoCronometro';
import Cabecalho from './components/Cabecalho';
import { Marca } from './components/Marca';
import AbasDaSecao from './components/AbasDaSecao';
import MenuLateral from './components/MenuLateral';
import { SidebarProvider } from './components/shadcn/sidebar';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { ResetPasswordPage } from './components/ResetPasswordPage';

// Helper para lazy load seguro
const safeLazy = <T extends React.ComponentType<any>>(
  importFn: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> => {
  return lazy(() =>
    importFn()
      .then((module) => {
        // Verificar se o módulo tem um default export válido
        if (!module || !module.default) {
          throw new Error('Módulo não possui export default válido');
        }
        return module;
      })
      .catch((err) => {
        // Não logar o erro aqui para evitar problemas de conversão
        // Apenas retornar um componente de fallback seguro
        return {
          default: (() => (
            <div className="p-8 text-center">
              <p>Erro ao carregar componente. Por favor, recarregue a página.</p>
            </div>
          )) as T,
        };
      })
  );
};

// Lazy load modals for better code splitting
const EditalManagementModal = safeLazy(() => import('./components/EditalManagementModal'));
const ActivateDefaultEditalModal = safeLazy(() => import('./components/ActivateDefaultEditalModal'));
const RegisterEditalModal = safeLazy(() => import('./components/RegisterEditalModal'));
const ConviteModal = safeLazy(() => import('./components/ConviteModal'));
const SalvarSessaoModal = safeLazy(() => import('./components/SalvarSessaoModal'));
const ConcluirMetaModal = safeLazy(() => import('./components/ConcluirMetaModal'));
const CriarFlashcardModal = safeLazy(() => import('./components/CriarFlashcardModal'));
const AgendarRevisoesModal = safeLazy(() => import('./components/AgendarRevisoesModal'));

// Lazy load heavy components that are conditionally rendered
const CronometroInteligente = safeLazy(() => import('./components/CronometroInteligente'));
const CommandPalette = safeLazy(() => import('./components/CommandPalette'));

// Hook para buscar dados dos stores quando o edital ativo muda
const useEditalDataSync = () => {
  const { editalAtivo } = useEditalStore();
  const { fetchDisciplinas } = useDisciplinasStore();
  const { fetchRevisoes } = useRevisoesStore();
  const { fetchErros } = useCadernoErrosStore();
  const { fetchSessoes, fetchTrilhas } = useEstudosStore();
  const { fetchCiclos } = useCiclosStore();

  useEffect(() => {
    if (editalAtivo?.id) {
      Promise.all([
        fetchDisciplinas(editalAtivo.id),
        fetchRevisoes(editalAtivo.id),
        fetchErros(editalAtivo.id), // O menu mostra quantos faltam refazer
        fetchSessoes(editalAtivo.id), // Busca todas as sessões para cálculo correto de ofensiva
        fetchCiclos(editalAtivo.id),
        fetchTrilhas(editalAtivo.id), // Necessário para o planejamento semanal no dashboard
      ]).catch(err => {
        console.error("Falha ao buscar dados do plano de estudo", err);
        toast.error("Não foi possível carregar os dados do plano de estudo.");
      });
    }
  }, [editalAtivo?.id]);
};

// Hook to fetch subscription data
const useSubscriptionDataSync = () => {
  const { user } = useAuthStore();
  const { fetchSubscription } = useSubscriptionStore();

  useEffect(() => {
    if (user?.id) {
      fetchSubscription();
    }
  }, [user?.id, fetchSubscription]);
}


// Chave nova: a antiga gravava 'dark' para todos, mesmo sem escolha da pessoa
const CHAVE_TEMA = 'eleva-tema';

const App: React.FC = () => {
  const [theme, setTheme] = useState<Theme>(() => localStorage.getItem(CHAVE_TEMA) === 'dark' ? 'dark' : 'light');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const { closeAllModals } = useModalStore();

  // Detectar se estamos no fluxo de recovery de senha (ANTES de qualquer autenticação)
  const [isRecoveryMode] = useState(() => {
    // Verificar hash da URL para token de recovery
    const hash = window.location.hash;
    const isRecovery = hash.includes('type=recovery') ||
      window.location.pathname === '/reset-password' ||
      (window as any).__IS_RECOVERY_FLOW__ === true ||
      sessionStorage.getItem('evolui_recovery_flow') === 'true';
    return isRecovery;
  });

  // Usar hook de navegação para obter view atual e função de navegação
  const { currentView, setActiveView } = useNavigation();

  const { isAuthenticated, checkAuth } = useAuthStore();
  const [isAppLoading, setIsAppLoading] = useState(true);
  const { fetchEditais } = useEditalStore();

  useKeyboardShortcuts({
    onBuscar: () => setIsCommandPaletteOpen(aberta => !aberta),
    onFechar: () => {
      closeAllModals();
      setIsCommandPaletteOpen(false);
    },
  });

  // Initialize auth state listener
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Fetch initial data once authenticated
  useEffect(() => {
    const loadInitialData = async () => {
      setIsAppLoading(true);
      try {
        await Promise.all([
          fetchEditais(),
        ]);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error || 'Erro desconhecido');
        console.error("Failed to load initial data:", errorMessage);
        toast.error("Falha ao carregar dados iniciais.");
      } finally {
        setIsAppLoading(false);
      }
    };
    if (isAuthenticated) {
      loadInitialData();
    } else {
      // If not authenticated, stop loading to show LandingPage
      setIsAppLoading(false);
    }
  }, [isAuthenticated, fetchEditais]);


  useEditalDataSync();
  useSubscriptionDataSync();

  useEffect(() => {
    document.documentElement.className = theme;
    localStorage.setItem(CHAVE_TEMA, theme);
  }, [theme]);

  const toggleTheme = () => setTheme(atual => (atual === 'light' ? 'dark' : 'light'));

  const { isPasswordRecovery } = useAuthStore();

  // PRIMEIRO: Verificar se estamos no fluxo de recovery de senha
  // Combina detecção de URL e evento do Supabase
  if (isRecoveryMode || isPasswordRecovery) {
    return <ResetPasswordPage />;
  }

  if (isAppLoading) {
    return (
      <div className="w-full h-screen flex flex-col items-center justify-center bg-background text-foreground">
        <Marca className="mb-3" />
        <p className="text-muted-foreground">Carregando seus estudos…</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LandingPage />;
  }

  return (
    <ErrorBoundary>
        <div className="flex h-dvh flex-col bg-background text-foreground font-sans overflow-hidden">
          <Toaster />

          {/* Lazy-loaded modals wrapped in Suspense */}
          <Suspense fallback={null}>
            <CommandPalette open={isCommandPaletteOpen} onOpenChange={setIsCommandPaletteOpen} />
          </Suspense>

          <Suspense fallback={null}>
            <SalvarSessaoModal />
            <ConcluirMetaModal />
            <EditalManagementModal />
            <ActivateDefaultEditalModal />
            <RegisterEditalModal />
            <ConviteModal />
            <CriarFlashcardModal />
            <AgendarRevisoesModal />
          </Suspense>

          <SidebarProvider className="min-h-0 flex-1">
            <MenuLateral activeView={currentView} setActiveView={setActiveView} />
            <div className="flex min-w-0 flex-1 flex-col">
              <Cabecalho
                theme={theme}
                toggleTheme={toggleTheme}
                setActiveView={setActiveView}
                onAbrirBusca={() => setIsCommandPaletteOpen(true)}
              />
              <main className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
                <div className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-6 sm:px-8 lg:px-10 lg:pt-7">
                  <AbasDaSecao activeView={currentView} setActiveView={setActiveView} />
                  <ErrorBoundary>
                    <AppRoutes setActiveView={setActiveView} />
                  </ErrorBoundary>
                </div>
                <BotaoCronometro />
                <Suspense fallback={null}>
                  <CronometroInteligente />
                </Suspense>
              </main>
            </div>
          </SidebarProvider>
        </div>
    </ErrorBoundary>
  );
};

export default App;
