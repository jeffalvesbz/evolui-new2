import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Progress } from '../lib/dashboardMocks';
import { useDailyGoalStore } from '../stores/useDailyGoalStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useMetasStore } from '../stores/useMetasStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { useUiStore } from '../stores/useUiStore';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import {
  DIAS, DiaSemana, MetaDiaria, MinutosPorDia, MODALIDADE_LABEL, ModalidadeMeta, calcularAcertos, compararMetas, getDiaSemana,
} from '../utils/metasDiarias';
import { CheckIcon, ClockIcon, EditIcon, PlayIcon, TargetIcon } from './icons';
import PremiumFeatureWrapper from './PremiumFeatureWrapper';
import { toast } from './Sonner';
import { Badge } from './ui/Badge';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Skeleton } from './ui/Skeleton';

const DIA_LABEL: Record<DiaSemana, string> = {
  seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado', dom: 'Domingo',
};

const formatarMinutos = (minutos: number) => {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h ? `${h}h${m ? ` ${m}min` : ''}` : `${m}min`;
};
const formatarData = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

const HorasModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { minutosPorDia, salvarMinutosPorDia, ocupado } = useMetasStore();
  const goalMinutes = useDailyGoalStore(state => state.goalMinutes);
  const [valores, setValores] = useState<Record<DiaSemana, string>>(
    () => Object.fromEntries(DIAS.map(d => [d, String(minutosPorDia?.[d] ?? goalMinutes)])) as Record<DiaSemana, string>
  );
  const [erro, setErro] = useState('');

  const salvar = async (event: React.FormEvent) => {
    event.preventDefault();
    const minutos = Object.fromEntries(DIAS.map(d => [d, Number(valores[d] || 0)])) as MinutosPorDia;
    if (DIAS.some(d => !Number.isInteger(minutos[d]) || minutos[d] < 0 || minutos[d] > 1440)) {
      return setErro('Use números inteiros de 0 a 1440.');
    }
    if (await salvarMinutosPorDia(minutos)) onClose();
  };

  return (
    <form onSubmit={salvar} noValidate className="flex min-h-0 flex-1 flex-col">
      <Modal.Header onClose={onClose}>
        <h2 className="text-lg font-bold text-foreground">Minutos por dia</h2>
      </Modal.Header>
      <Modal.Body className="space-y-4">
        <p className="text-sm text-muted-foreground">Use 0 nos dias de folga. A fila é replanejada ao salvar.</p>
        <div className="grid grid-cols-2 gap-3">
          {DIAS.map(dia => (
            <Input
              key={dia}
              id={`minutos-${dia}`}
              label={DIA_LABEL[dia]}
              type="number"
              min={0}
              max={1440}
              inputMode="numeric"
              value={valores[dia]}
              onChange={e => setValores(v => ({ ...v, [dia]: e.target.value }))}
            />
          ))}
        </div>
        {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={ocupado}>Salvar</Button>
      </Modal.Footer>
    </form>
  );
};

const EditarModal: React.FC<{ meta: MetaDiaria; onClose: () => void }> = ({ meta, onClose }) => {
  const { editarMeta, ocupado } = useMetasStore();
  const [modalidade, setModalidade] = useState<ModalidadeMeta>(meta.modalidade);
  const [minutos, setMinutos] = useState(String(meta.minutos));
  const [erro, setErro] = useState('');

  const salvar = async (event: React.FormEvent) => {
    event.preventDefault();
    const valor = Number(minutos);
    if (!Number.isInteger(valor) || valor < 1 || valor > 1440) return setErro('Informe de 1 a 1440 minutos.');
    if (await editarMeta(meta.id, { modalidade, minutos: valor })) onClose();
  };

  return (
    <form onSubmit={salvar} noValidate className="flex min-h-0 flex-1 flex-col">
      <Modal.Header onClose={onClose}>
        <h2 className="text-lg font-bold text-foreground break-words">{meta.titulo}</h2>
      </Modal.Header>
      <Modal.Body className="space-y-4">
        <Select
          id="editar-modalidade"
          label="Modalidade"
          value={modalidade}
          onChange={e => setModalidade(e.target.value as ModalidadeMeta)}
          options={Object.entries(MODALIDADE_LABEL).map(([value, label]) => ({ value, label }))}
        />
        <Input id="editar-minutos" label="Minutos" type="number" min={1} max={1440} inputMode="numeric" value={minutos} onChange={e => setMinutos(e.target.value)} />
        {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={ocupado}>Salvar</Button>
      </Modal.Footer>
    </form>
  );
};

const LinhaMeta: React.FC<{ meta: MetaDiaria; hoje: string; destaque: boolean; onEditar: () => void }> = ({
  meta, hoje, destaque, onEditar,
}) => {
  const sessoes = useEstudosStore(state => state.sessoes);
  const cronometroAtivo = useEstudosStore(state => state.sessaoAtual?.metaId === meta.id);
  const openMetaModal = useUiStore(state => state.openMetaModal);
  const acertos = calcularAcertos(sessoes, meta.topico_id);

  const iniciar = () => {
    const { sessaoAtual, iniciarSessao, retomarSessao } = useEstudosStore.getState();
    if (cronometroAtivo) {
      retomarSessao();
      if (useUiStore.getState().isTimerMinimized) useUiStore.getState().toggleTimerMinimized();
      return;
    }
    if (sessaoAtual) {
      toast.warning('Encerre o cronômetro em andamento antes de iniciar outra meta.');
      return;
    }
    iniciarSessao(
      { id: meta.topico_id ?? `meta-${meta.id}`, nome: meta.titulo, disciplinaId: meta.disciplina_id ?? undefined },
      'cronometro',
      { origemTrilha: meta.origem === 'trilha', metaId: meta.id }
    );
  };

  return (
    <li
      className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${
        destaque ? 'border-primary bg-accent' : 'border-border bg-card'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          {destaque && <Badge variant="primary" size="xs" className="border-primary">Próxima</Badge>}
          {meta.data_original < hoje && (
            <Badge variant="danger" size="xs">Atrasada · {formatarData(meta.data_original)}</Badge>
          )}
          {meta.origem === 'extra' && <Badge size="xs">Extra</Badge>}
          <span className="text-xs text-muted-foreground">{meta.disciplina_nome || 'Sem disciplina'}</span>
        </div>
        <p className="font-semibold text-foreground break-words">{meta.titulo}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {MODALIDADE_LABEL[meta.modalidade]} · {formatarMinutos(meta.minutos)} ·{' '}
          {acertos === null ? 'sem questões ainda' : `${acertos}% de acertos`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          size="sm"
          variant={destaque ? 'primary' : 'outline'}
          leftIcon={cronometroAtivo ? <ClockIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
          onClick={iniciar}
          aria-label={`${cronometroAtivo ? 'Continuar' : 'Iniciar'} ${meta.titulo}`}
        >
          {cronometroAtivo ? 'Continuar' : 'Iniciar'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<CheckIcon className="h-4 w-4" />}
          onClick={() => openMetaModal(meta.id)}
          aria-label={`Concluir ${meta.titulo}`}
        >
          Concluir
        </Button>
        <Button size="sm" variant="ghost" onClick={onEditar} aria-label={`Editar ${meta.titulo}`}>
          <EditIcon className="h-4 w-4" />
        </Button>
      </div>
    </li>
  );
};

const Fila: React.FC<{ studyPlanId: string }> = ({ studyPlanId }) => {
  const store = useMetasStore();
  const { hoje, minutosPorDia, precisaHoras, erro, ocupado, carregar, desfazerConclusao } = store;
  const [horasAbertas, setHorasAbertas] = useState(false);
  const [editando, setEditando] = useState<MetaDiaria | null>(null);

  useEffect(() => {
    carregar(studyPlanId);
  }, [studyPlanId, carregar]);

  // Aba aberta de um dia para o outro
  useEffect(() => {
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

  const metas = store.studyPlanId === studyPlanId ? store.metas : [];
  const pendentes = metas.filter(m => m.status === 'pendente').sort(compararMetas);
  const deHoje = pendentes.filter(m => m.data_planejada <= hoje);
  const proximas = pendentes.filter(m => m.data_planejada > hoje);
  const concluidas = metas.filter(m => m.status === 'concluida' && m.data_conclusao === hoje);
  const total = deHoje.length + concluidas.length;
  const percentual = total ? Math.round((concluidas.length / total) * 100) : 0;
  const proximaData = proximas.map(m => m.data_planejada).sort()[0];
  const carregando = store.loading && metas.length === 0;
  const capacidade = minutosPorDia?.[getDiaSemana(hoje)] ?? 0;

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardDescription className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-primary">
            <TargetIcon className="h-4 w-4" />
            Metas do dia
          </CardDescription>
          <CardTitle className="mt-1">
            {total ? `${concluidas.length} de ${total} concluídas` : 'Sua fila de hoje'}
          </CardTitle>
        </div>
        <Button size="sm" variant="outline" disabled={carregando || erro} leftIcon={<ClockIcon className="h-4 w-4" />} onClick={() => setHorasAbertas(true)}>
          {precisaHoras || !minutosPorDia ? 'Minutos por dia' : capacidade ? `Hoje: ${formatarMinutos(capacidade)}` : 'Hoje: folga'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {total > 0 && <Progress value={percentual} />}

        {erro ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
            <p className="text-sm text-muted-foreground">Não foi possível carregar as metas do dia.</p>
            <Button size="sm" variant="outline" onClick={() => carregar(studyPlanId)}>Tentar de novo</Button>
          </div>
        ) : carregando ? (
          <div className="space-y-3" aria-label="Carregando metas">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : (
          <>
            {precisaHoras && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                <p className="text-sm text-foreground">
                  Informe quantos minutos você estuda em cada dia para a fila ser planejada.
                </p>
                <Button size="sm" onClick={() => setHorasAbertas(true)}>Definir horas</Button>
              </div>
            )}
            {deHoje.length > 0 && (
              <ul className="space-y-3">
                {deHoje.map((meta, i) => (
                  <LinhaMeta key={meta.id} meta={meta} hoje={hoje} destaque={i === 0} onEditar={() => setEditando(meta)} />
                ))}
              </ul>
            )}
            {deHoje.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {concluidas.length > 0 ? 'Tudo concluído por hoje.' : 'Nenhuma meta para hoje.'}{' '}
                {proximaData
                  ? `A próxima é em ${formatarData(proximaData)}.`
                  : 'Monte sua trilha no Planejamento para gerar novas metas.'}
              </p>
            )}
            {concluidas.length > 0 && (
              <ul className="divide-y divide-border border-t border-border" aria-label="Concluídas hoje">
                {concluidas.map(meta => (
                  <li key={meta.id} className="flex items-center gap-3 py-2">
                    <CheckIcon className="h-4 w-4 shrink-0 text-emerald-500" />
                    <span className="min-w-0 flex-1 text-sm text-muted-foreground break-words">{meta.titulo}</span>
                    <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => desfazerConclusao(meta.id)} aria-label={`Desfazer ${meta.titulo}`}>
                      Desfazer
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </CardContent>

      <Modal isOpen={horasAbertas} onClose={() => setHorasAbertas(false)} size="md" className="!bg-background">
        {horasAbertas && <HorasModal onClose={() => setHorasAbertas(false)} />}
      </Modal>
      <Modal isOpen={!!editando} onClose={() => setEditando(null)} size="sm" className="!bg-background">
        {editando && <EditarModal key={editando.id} meta={editando} onClose={() => setEditando(null)} />}
      </Modal>
    </Card>
  );
};

/** Fila de metas do dia. Segue a mesma restrição Premium da trilha semanal. */
const FilaMetas: React.FC = () => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());

  if (!editalId) return null;
  return (
    <section>
      {bloqueado ? (
        <PremiumFeatureWrapper isLocked requiredPlan="premium" feature="Transforme sua trilha em uma fila de metas do dia">
          <Card>
            <CardHeader>
              <CardTitle>Metas do dia</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
        </PremiumFeatureWrapper>
      ) : (
        <Fila studyPlanId={editalId} />
      )}
    </section>
  );
};

export default FilaMetas;
