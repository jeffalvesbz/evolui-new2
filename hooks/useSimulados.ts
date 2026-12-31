import { useEffect, useMemo } from 'react';
import { useEditalStore } from '../stores/useEditalStore';
import { useStudyStore } from '../stores/useStudyStore';
import { darNotas } from '../utils/desempenho';

/** Simulados do plano aberto, do mais recente para o mais antigo. Só são buscados pelas telas que os usam. */
export const useSimulados = () => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const { simulations, loading, fetchSimulados } = useStudyStore();
  useEffect(() => {
    if (editalId) fetchSimulados(editalId);
  }, [editalId, fetchSimulados]);
  const simulados = useMemo(() => darNotas(simulations.filter(s => s.studyPlanId === editalId)), [simulations, editalId]);
  return { simulados, loading };
};
