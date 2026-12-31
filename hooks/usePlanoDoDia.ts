import { useEffect } from 'react';
import { useMetasStore } from '../stores/useMetasStore';
import { getSaoPauloDateISO } from '../utils/dateUtils';

/** Carrega o plano e volta a carregar quando o dia vira com a aba aberta. */
export const usePlanoDoDia = (studyPlanId?: string) => {
  const carregar = useMetasStore(state => state.carregar);
  useEffect(() => {
    if (!studyPlanId) return;
    carregar(studyPlanId);
    const verificarDia = () => {
      if (!document.hidden && getSaoPauloDateISO() !== useMetasStore.getState().hoje) carregar(studyPlanId);
    };
    document.addEventListener('visibilitychange', verificarDia);
    const intervalo = window.setInterval(verificarDia, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', verificarDia);
      window.clearInterval(intervalo);
    };
  }, [studyPlanId, carregar]);
};
