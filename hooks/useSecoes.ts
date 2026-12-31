import { montarSecoes, type Secao } from '../components/navegacao';
import { useCadernoErrosStore } from '../stores/useCadernoErrosStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useMentoriaStore } from '../stores/useMentoriaStore';
import { useMetasStore } from '../stores/useMetasStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import { useIsAdmin } from './useIsAdmin';

/** As seções do menu e quantas coisas esperam a pessoa em cada tela. */
export const useSecoes = (): { secoes: Secao[]; contadores: Record<string, number> } => {
  const isAdmin = useIsAdmin();
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const { metas, hoje, studyPlanId } = useMetasStore();
  const { mentoria, planoId } = useMentoriaStore();
  const revisoes = useRevisoesStore(state => state.revisoes);
  const errosParaRefazer = useCadernoErrosStore(state => state.erros.filter(e => !e.resolvido).length);

  const doMentor = planoId === editalId ? mentoria : null;
  const hojeReal = getSaoPauloDateISO();
  return {
    secoes: montarSecoes(!!doMentor, isAdmin),
    contadores: {
      atividades: studyPlanId === editalId ? metas.filter(m => m.status === 'pendente' && m.data_planejada <= hoje).length : 0,
      erros: editalId ? errosParaRefazer : 0,
      revisoes: editalId ? revisoes.filter(r => r.status !== 'concluida' && r.data_prevista.slice(0, 10) <= hojeReal).length : 0,
      recados: doMentor?.recados.filter(r => r.novo).length ?? 0,
    },
  };
};
