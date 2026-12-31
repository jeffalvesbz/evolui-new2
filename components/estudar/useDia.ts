import { useMemo } from 'react';
import { useEditalSync } from '../../hooks/useEditalSync';
import { usePlanoDoDia } from '../../hooks/usePlanoDoDia';
import { useEditalStore } from '../../stores/useEditalStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useSubscriptionStore } from '../../stores/useSubscriptionStore';
import { addDaysISO } from '../../utils/dateUtils';
import { compararMetas, getDiaSemana, pausaDoDia } from '../../utils/metasDiarias';
import { resumirDia } from '../../utils/resumos';
import type { ProximoDia } from '../ModaisPlano';
import { porExtenso } from '../plano/datas';

/** `pronto` quando há um plano aberto para mostrar; os outros dizem por que não há. */
export type EstadoDoDia = 'sem-edital' | 'bloqueado' | 'erro' | 'carregando' | 'pausado' | 'sem-horas' | 'pronto';

/** O dia de estudo que Início e Atividades de hoje mostram. */
export const useDia = () => {
  useEditalSync();
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());
  usePlanoDoDia(bloqueado ? undefined : editalId);
  const store = useMetasStore();
  const { metas, proximas, hoje, minutosPorDia } = store;

  const { feitas, faltam, proximo } = useMemo(() => {
    const pendentes = metas.filter(m => m.status === 'pendente').sort(compararMetas);
    const futuras = pendentes.filter(m => m.data_planejada > hoje);
    const data = [...futuras.map(m => m.data_planejada), ...proximas.map(a => a.data)].sort()[0];
    const proximo: ProximoDia | null = data
      ? {
          nome: data === addDaysISO(hoje, 1) ? 'amanhã' : porExtenso(data, data <= addDaysISO(hoje, 6) ? 'EEEE' : "d 'de' MMMM"),
          metas: futuras.filter(m => m.data_planejada === data),
          atividades: proximas.filter(a => a.data === data),
        }
      : null;
    return {
      feitas: metas.filter(m => m.status === 'concluida' && m.data_conclusao === hoje).sort(compararMetas),
      faltam: pendentes.filter(m => m.data_planejada <= hoje),
      proximo,
    };
  }, [metas, proximas, hoje]);

  const doPlano = store.studyPlanId === editalId;
  const pausa = doPlano ? pausaDoDia(store.pausas, hoje) : null;
  const estado: EstadoDoDia = !editalId ? 'sem-edital'
    : bloqueado ? 'bloqueado'
    : doPlano && store.erro ? 'erro'
    : !doPlano || (store.loading && !minutosPorDia && metas.length === 0) ? 'carregando'
    : pausa ? 'pausado'
    : store.precisaHoras || !minutosPorDia ? 'sem-horas'
    : 'pronto';

  const lista = useMemo(() => [...feitas, ...faltam], [feitas, faltam]);
  return {
    editalId,
    estado,
    pausa,
    hoje,
    feitas,
    faltam,
    lista,
    proximo,
    resumo: useMemo(() => resumirDia(lista), [lista]),
    capacidade: minutosPorDia?.[getDiaSemana(hoje)] ?? 0,
    dataDeHoje: porExtenso(hoje, "EEEE, d 'de' MMMM").replace(/^./, c => c.toUpperCase()).replace('-feira', ''),
    podeAdiantar: store.motorAtivo && !!proximo,
    nadaPlanejado: proximas.length === 0 && metas.every(m => m.status !== 'pendente'),
  };
};

export type Dia = ReturnType<typeof useDia>;
