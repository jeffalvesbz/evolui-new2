import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PAGAMENTO_ATIVO } from '../src/config/pagamento';
import { ProtectedAdminRoute } from '../components/ProtectedAdminRoute';
import LoadingSpinner from '../components/LoadingSpinner';
import { DashboardSkeleton } from '../components/skeletons';
import { LoginPage } from '../components/LoginPage';
import { LandingPage } from '../components/LandingPage';
import { ResetPasswordPage } from '../components/ResetPasswordPage';

// Mapeamento de rotas para views
const routeToViewMap: Record<string, string> = {
  '/dashboard': 'dashboard',
  '/atividades': 'atividades',
  '/planejamento': 'planejamento',
  '/ciclos': 'ciclos',
  '/ajustar': 'ajustar',
  '/materias': 'materias',
  '/horarios': 'horarios',
  '/materiais': 'materiais',
  '/anotacoes': 'anotacoes',
  '/recados': 'recados',
  '/edital': 'edital',
  '/estatisticas': 'estatisticas',
  '/horas': 'horas',
  '/lancar': 'lancar',
  '/analise': 'analise',
  '/flashcards': 'flashcards',
  '/revisoes': 'revisoes',
  '/erros': 'erros',
  '/historico': 'historico',
  '/simulados': 'simulados',
  '/configuracoes': 'configuracoes',
  '/pagamento': 'pagamento',
  '/admin/cargos': 'admin-cargos',
  '/admin/editais': 'admin-editais',
  '/admin/flashcards': 'admin-flashcards',
};

const viewToRouteMap: Record<string, string> = {
  'dashboard': '/dashboard',
  'atividades': '/atividades',
  'planejamento': '/planejamento',
  'ciclos': '/ciclos',
  'ajustar': '/ajustar',
  'materias': '/materias',
  'horarios': '/horarios',
  'materiais': '/materiais',
  'anotacoes': '/anotacoes',
  'recados': '/recados',
  'edital': '/edital',
  'estatisticas': '/estatisticas',
  'horas': '/horas',
  'lancar': '/lancar',
  'analise': '/analise',
  'flashcards': '/flashcards',
  'revisoes': '/revisoes',
  'erros': '/erros',
  'historico': '/historico',
  'simulados': '/simulados',
  'configuracoes': '/configuracoes',
  'pagamento': '/pagamento',
  'admin-cargos': '/admin/cargos',
  'admin-editais': '/admin/editais',
  'admin-flashcards': '/admin/flashcards',
};

// Função para converter pathname em view
export const getViewFromPath = (pathname: string): string => {
  // /admin/cargos/123 continua na seção /admin/cargos
  const caminho = pathname.startsWith('/admin/') ? pathname.split('/').slice(0, 3).join('/') : pathname;
  return routeToViewMap[caminho] || 'dashboard';
};

// Função para converter view em rota
export const getRouteFromView = (view: string): string => {
  return viewToRouteMap[view] || '/dashboard';
};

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

// Lazy load de componentes para code splitting
const Inicio = safeLazy(() => import('../components/estudar/Inicio'));
const Atividades = safeLazy(() => import('../components/estudar/Atividades'));
const Recados = safeLazy(() => import('../components/Recados'));
const HistoricoPage = safeLazy(() => import('../components/HistoricoPage'));
const Plano = safeLazy(() => import('../components/plano/Plano'));
const Anotacoes = safeLazy(() => import('../components/Anotacoes'));
const CicloPlano = safeLazy(() => import('../components/plano/CicloPlano'));
const FlashcardsPage = safeLazy(() => import('../components/FlashcardsPage'));
const Simulados = safeLazy(() => import('../components/Simulados'));
const RevisoesPage = safeLazy(() => import('../components/RevisoesPage'));
const CadernoErros = safeLazy(() => import('../components/CadernoErros'));
const LancarQuestoes = safeLazy(() => import('../components/questoes/LancarQuestoes'));
const AnaliseQuestoes = safeLazy(() => import('../components/questoes/AnaliseQuestoes'));
const HorasEstudo = safeLazy(() => import('../components/HorasEstudo'));
const Estatisticas = safeLazy(() => import('../components/Estatisticas'));
const Configuracoes = safeLazy(() => import('../components/Configuracoes'));
const PaymentPage = safeLazy(() => import('../components/PaymentPageStripe'));

// Admin Pages
const AdminCargos = safeLazy(() => import('../src/pages/admin/cargos/index'));
const AdminCargo = safeLazy(() => import('../src/pages/admin/cargos/[id]'));
const AdminEditaisList = safeLazy(() => import('../src/pages/admin/editais/index'));
const AdminEditalNovo = safeLazy(() => import('../src/pages/admin/editais/novo'));
const AdminEditalDetalhes = safeLazy(() => import('../src/pages/admin/editais/[id]'));
const AdminDisciplinaDetalhes = safeLazy(() => import('../src/pages/admin/editais/[id]/disciplina/[disciplinaId]'));
const AdminSolicitacoesEditais = safeLazy(() => import('../src/pages/admin/editais/solicitacoes'));

// Admin Flashcards Pages
const AdminFlashcardsList = safeLazy(() => import('../src/pages/admin/flashcards/index'));
const AdminFlashcardsNovo = safeLazy(() => import('../src/pages/admin/flashcards/novo'));
const AdminFlashcardsEdit = safeLazy(() => import('../src/pages/admin/flashcards/[id]'));

// User Pages
const UserEditaisDashboard = safeLazy(() => import('../src/pages/dashboard/editais'));
const MinhasSolicitacoes = safeLazy(() => import('../src/pages/dashboard/minhas-solicitacoes'));

interface AppRoutesProps {
  setActiveView: (view: string) => void;
  theme?: 'light' | 'dark';
  toggleTheme?: () => void;
}

export const AppRoutes: React.FC<AppRoutesProps> = ({ setActiveView, theme = 'dark', toggleTheme = () => { } }) => {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="/dashboard"
          element={
            <Suspense fallback={<DashboardSkeleton />}>
              <Inicio setActiveView={setActiveView} />
            </Suspense>
          }
        />
        <Route path="/atividades" element={<Atividades setActiveView={setActiveView} />} />
        <Route path="/ajustar" element={<Plano ver="ajustar" />} />
        <Route path="/materias" element={<Plano ver="materias" />} />
        <Route path="/horarios" element={<Plano ver="horarios" />} />
        <Route path="/materiais" element={<Plano ver="materiais" />} />
        <Route path="/anotacoes" element={<Anotacoes />} />
        <Route path="/recados" element={<Recados />} />
        <Route path="/planejamento" element={<Plano ver="semana" />} />
        <Route path="/ciclos" element={<CicloPlano />} />
        <Route path="/historico" element={<HistoricoPage setActiveView={setActiveView} />} />
        <Route path="/edital" element={<Plano ver="edital" />} />
        <Route path="/flashcards" element={<FlashcardsPage />} />
        <Route path="/simulados" element={<Simulados />} />
        <Route path="/revisoes" element={<RevisoesPage />} />
        <Route path="/erros" element={<CadernoErros />} />
        <Route path="/estatisticas" element={<Estatisticas setActiveView={setActiveView} />} />
        <Route path="/horas" element={<HorasEstudo />} />
        <Route path="/lancar" element={<LancarQuestoes setActiveView={setActiveView} />} />
        <Route path="/analise" element={<AnaliseQuestoes setActiveView={setActiveView} />} />
        <Route path="/configuracoes" element={<Configuracoes theme={theme} toggleTheme={toggleTheme} />} />

        {/* Admin Routes - Protegidas */}
        <Route path="/admin/cargos" element={<ProtectedAdminRoute><AdminCargos /></ProtectedAdminRoute>} />
        <Route path="/admin/cargos/:id" element={<ProtectedAdminRoute><AdminCargo /></ProtectedAdminRoute>} />
        <Route path="/admin/editais" element={<ProtectedAdminRoute><AdminEditaisList /></ProtectedAdminRoute>} />
        <Route path="/admin/editais/novo" element={<ProtectedAdminRoute><AdminEditalNovo /></ProtectedAdminRoute>} />
        <Route path="/admin/editais/solicitacoes" element={<ProtectedAdminRoute><AdminSolicitacoesEditais /></ProtectedAdminRoute>} />
        <Route path="/admin/editais/:id" element={<ProtectedAdminRoute><AdminEditalDetalhes /></ProtectedAdminRoute>} />
        <Route path="/admin/editais/:id/disciplina/:disciplinaId" element={<ProtectedAdminRoute><AdminDisciplinaDetalhes /></ProtectedAdminRoute>} />

        {/* Admin Flashcards Routes */}
        <Route path="/admin/flashcards" element={<ProtectedAdminRoute><AdminFlashcardsList /></ProtectedAdminRoute>} />
        <Route path="/admin/flashcards/novo" element={<ProtectedAdminRoute><AdminFlashcardsNovo /></ProtectedAdminRoute>} />
        <Route path="/admin/flashcards/:id" element={<ProtectedAdminRoute><AdminFlashcardsEdit /></ProtectedAdminRoute>} />

        {/* User Dashboard Routes */}
        <Route path="/dashboard/editais" element={<UserEditaisDashboard />} />
        <Route path="/dashboard/minhas-solicitacoes" element={<MinhasSolicitacoes />} />

        {/* Payment Route */}
        <Route path="/pagamento" element={PAGAMENTO_ATIVO ? <PaymentPage /> : <Navigate to="/dashboard" replace />} />

        {/* Reset Password Route */}
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
};
