import { toast } from '../Sonner';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useUiStore } from '../../stores/useUiStore';
import type { MetaDiaria } from '../../utils/metasDiarias';

/** Começa o cronômetro da atividade, ou reabre o que já está contando para ela. */
export const iniciarMeta = (meta: MetaDiaria, modo: 'cronometro' | 'pomodoro' = 'cronometro') => {
  const { sessaoAtual, iniciarSessao, retomarSessao } = useEstudosStore.getState();
  if (sessaoAtual?.metaId === meta.id) {
    retomarSessao();
    if (useUiStore.getState().isTimerMinimized) useUiStore.getState().toggleTimerMinimized();
    return;
  }
  if (sessaoAtual) {
    toast.warning('Encerre o cronômetro em andamento antes de começar outra atividade.');
    return;
  }
  iniciarSessao(
    { id: meta.topico_id ?? `meta-${meta.id}`, nome: meta.titulo, disciplinaId: meta.disciplina_id ?? undefined },
    modo,
    { origemTrilha: meta.origem === 'trilha', metaId: meta.id }
  );
};
