import React, { useEffect, useState } from 'react';
import { useDailyGoalStore } from '../stores/useDailyGoalStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useMetasStore } from '../stores/useMetasStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { useUiStore } from '../stores/useUiStore';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import {
  DIAS, DiaSemana, MetaDiaria, MinutosPorDia, MODALIDADE_LABEL, ModalidadeMeta, calcularAcertos, compararMetas, getDiaSemana,
  orientacaoDaMeta, pausadoDesde,
} from '../utils/metasDiarias';
import { BookOpenIcon, CheckCircle2Icon, CheckIcon, ClockIcon, EditIcon, LinkIcon, PauseIcon, PlayIcon } from './icons';
import PremiumFeatureWrapper from './PremiumFeatureWrapper';
import { toast } from './Sonner';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Skeleton } from './ui/Skeleton';

const DIA_LABEL: Record<DiaSemana, string> = {
  seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado', dom: 'Domingo',
};

const LIMITES_TEORIA = [1, 2, 3, 4, 5, 6];

const formatarMinutos = (minutos: number) => {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h ? `${h}h${m ? ` ${m}min` : ''}` : `${m}min`;
};
const formatarData = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

export const HorasModal: React.FC<{ onClose: () => void; sugestao?: MinutosPorDia | null }> = ({ onClose, sugestao }) => {
  const { minutosPorDia, limiteTeoria, salvarRotina, ocupado } = useMetasStore();
  const goalMinutes = useDailyGoalStore(state => state.goalMinutes);
  const [valores, setValores] = useState<Record<DiaSemana, string>>(
    () => Object.fromEntries(DIAS.map(d => [d, String(sugestao?.[d] ?? minutosPorDia?.[d] ?? goalMinutes)])) as Record<DiaSemana, string>
  );
  const [limite, setLimite] = useState(String(limiteTeoria ?? ''));
  const [erro, setErro] = useState('');

  const salvar = async (event: React.FormEvent) => {
    event.preventDefault();
    const minutos = Object.fromEntries(DIAS.map(d => [d, Number(valores[d] || 0)])) as MinutosPorDia;
    if (DIAS.some(d => !Number.isInteger(minutos[d]) || minutos[d] < 0 || minutos[d] > 1440)) {
      return setErro('Use números inteiros de 0 a 1440.');
    }
    if (await salvarRotina(minutos, Number(limite) || null)) onClose();
  };

  return (
    <form onSubmit={salvar} noValidate className="flex min-h-0 flex-1 flex-col">
      <Modal.Header onClose={onClose}>
        <h2 className="text-lg font-bold text-foreground">Minutos por dia</h2>
      </Modal.Header>
      <Modal.Body className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {sugestao && 'Já preenchemos com o tempo que termina o plano antes da prova. Mude o que quiser. '}
          Use 0 nos dias de folga. A fila é replanejada ao salvar.
        </p>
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
        <Select
          id="limite-teoria"
          label="Matérias de teoria por dia"
          helperText="Vale para teoria e lei seca. Questões e revisões ficam livres."
          value={limite}
          onChange={e => setLimite(e.target.value)}
          options={[
            { value: '', label: 'Sem limite' },
            ...LIMITES_TEORIA.map(n => ({ value: String(n), label: n === 1 ? '1 matéria' : `Até ${n} matérias` })),
          ]}
        />
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={ocupado}>Salvar</Button>
      </Modal.Footer>
    </form>
  );
};

const PausarModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { pausar, ocupado } = useMetasStore();
  return (
    <>
      <Modal.Header onClose={onClose}>
        <h2 className="text-lg font-bold text-foreground">Pausar o plano?</h2>
      </Modal.Header>
      <Modal.Body className="space-y-3 text-[15px]">
        <p>Nenhuma meta atrasa enquanto o plano estiver pausado. Quando você retomar, as metas vão para a frente pelos dias parados.</p>
        <p className="text-muted-foreground">As revisões e a data da prova não mudam.</p>
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button loading={ocupado} onClick={async () => { if (await pausar()) onClose(); }}>Pausar plano</Button>
      </Modal.Footer>
    </>
  );
};

const PlanoPausado: React.FC<{ desde: string; hoje: string }> = ({ desde, hoje }) => {
  const { retomar, ocupado } = useMetasStore();
  const dias = Math.round((Date.parse(hoje) - Date.parse(desde)) / 86_400_000);
  return (
    <div className="rounded-3xl bg-mata p-6 text-mata-foreground sm:p-8">
      <p className="font-display text-2xl font-bold">Plano pausado {dias > 0 ? `desde ${formatarData(desde)}` : 'hoje'}</p>
      <p className="mt-2 max-w-prose text-mata-foreground/80">
        {dias > 0
          ? `Nenhuma meta atrasou na pausa. Ao retomar, elas vão ${dias} ${dias === 1 ? 'dia' : 'dias'} para a frente.`
          : 'Suas metas esperam por você. Nada atrasa até você retomar.'}
      </p>
      <Button variant="marca" className="mt-6" loading={ocupado} leftIcon={<PlayIcon className="h-5 w-5" weight="fill" />} onClick={retomar}>
        Retomar plano
      </Button>
    </div>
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
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={ocupado}>Salvar</Button>
      </Modal.Footer>
    </form>
  );
};

interface ItemMetaProps {
  meta: MetaDiaria;
  hoje: string;
  onEditar: () => void;
}

const useMeta = (meta: MetaDiaria) => {
  const sessoes = useEstudosStore(state => state.sessoes);
  const emAndamento = useEstudosStore(state => state.sessaoAtual?.metaId === meta.id);
  const openMetaModal = useUiStore(state => state.openMetaModal);
  const acertos = calcularAcertos(sessoes, meta.topico_id);

  const iniciar = () => {
    const { sessaoAtual, iniciarSessao, retomarSessao } = useEstudosStore.getState();
    if (emAndamento) {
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

  return {
    emAndamento,
    iniciar,
    concluir: () => openMetaModal(meta.id),
    detalhes: [
      MODALIDADE_LABEL[meta.modalidade],
      formatarMinutos(meta.minutos),
      acertos === null ? 'sem questões ainda' : `${acertos}% de acertos`,
    ],
  };
};

const Situacao: React.FC<{ meta: MetaDiaria; hoje: string; className: string }> = ({ meta, hoje, className }) => (
  <>
    {meta.data_original < hoje && <span className={className}>Atrasada desde {formatarData(meta.data_original)}</span>}
    {meta.origem === 'extra' && <span>Meta extra</span>}
  </>
);

/** Caderno, link e dica (recolhida) do mentor. */
const OrientacaoMeta: React.FC<{ meta: MetaDiaria; className: string }> = ({ meta, className }) => {
  const propria = useMetasStore(state => (meta.chave_origem ? state.orientacoes[meta.chave_origem] : undefined));
  const cadernos = useMetasStore(state => state.cadernos);
  const { caderno, dica, link } = orientacaoDaMeta(meta, propria, cadernos);
  if (!caderno && !dica && !link) return null;
  return (
    <div className={`flex flex-wrap items-start gap-x-5 gap-y-1 ${className}`}>
      {caderno && (
        <a href={caderno} target="_blank" rel="noopener noreferrer" aria-label={`Caderno de ${meta.titulo}`} className="inline-flex items-center gap-1.5 py-1 font-medium underline underline-offset-4">
          <BookOpenIcon className="h-4 w-4" />Caderno
        </a>
      )}
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 py-1 font-medium underline underline-offset-4">
          <LinkIcon className="h-4 w-4" />Abrir material
        </a>
      )}
      {dica && (
        <details className="min-w-0 max-w-prose">
          <summary className="cursor-pointer py-1 font-medium">Dica do mentor</summary>
          <p className="whitespace-pre-line break-words pb-1">{dica}</p>
        </details>
      )}
    </div>
  );
};

/** A meta do topo da fila: a única grifada na tela. */
const MetaAtual: React.FC<ItemMetaProps> = ({ meta, hoje, onEditar }) => {
  const { emAndamento, iniciar, concluir, detalhes } = useMeta(meta);
  const claro = 'text-mata-foreground hover:bg-mata-foreground/10';
  return (
    <div className="rounded-3xl bg-mata p-6 text-mata-foreground sm:p-8">
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-mata-foreground/80">
        <span className="font-semibold text-mata-foreground">{emAndamento ? 'Estudando agora' : 'Próxima'}</span>
        <span>{meta.disciplina_nome || 'Sem disciplina'}</span>
        <Situacao meta={meta} hoje={hoje} className="text-marca" />
      </div>
      <h3 className="break-words text-2xl font-bold leading-snug sm:text-[32px] sm:leading-snug">
        {meta.titulo}
      </h3>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-mata-foreground/80">
        {detalhes.map(d => <li key={d}>{d}</li>)}
      </ul>
      <OrientacaoMeta meta={meta} className="mt-4 text-[15px]" />
      <div className="mt-7 flex flex-wrap items-center gap-2">
        <Button
          variant="marca"
          leftIcon={emAndamento ? <ClockIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" weight="fill" />}
          onClick={iniciar}
          aria-label={`${emAndamento ? 'Continuar' : 'Iniciar'} ${meta.titulo}`}
        >
          {emAndamento ? 'Continuar' : 'Iniciar'}
        </Button>
        <Button variant="ghost" className={`border border-mata-foreground/30 ${claro}`} leftIcon={<CheckIcon className="h-5 w-5" />} onClick={concluir} aria-label={`Concluir ${meta.titulo}`}>
          Concluir
        </Button>
        <Button variant="ghost" className={`!px-3 ${claro}`} onClick={onEditar} aria-label={`Editar ${meta.titulo}`}>
          <EditIcon className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
};

const LinhaMeta: React.FC<ItemMetaProps> = ({ meta, hoje, onEditar }) => {
  const { emAndamento, iniciar, concluir, detalhes } = useMeta(meta);
  const acao = 'flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground';
  return (
    <li className="flex items-center gap-3 py-3.5 sm:gap-4">
      <button
        type="button"
        onClick={concluir}
        aria-label={`Concluir ${meta.titulo}`}
        title="Concluir"
        className="group flex h-10 w-10 shrink-0 items-center justify-center"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-muted-foreground/50 transition-colors group-hover:border-primary group-hover:bg-primary">
          <CheckIcon className="h-3.5 w-3.5 text-transparent group-hover:text-primary-foreground" weight="bold" />
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <p className="break-words font-semibold leading-snug">{meta.titulo}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
          <Situacao meta={meta} hoje={hoje} className="font-medium text-destructive" />
          <span>{meta.disciplina_nome || 'Sem disciplina'}</span>
          {detalhes.map(d => <span key={d}>{d}</span>)}
        </p>
        <OrientacaoMeta meta={meta} className="mt-0.5 text-sm" />
      </div>
      <div className="flex shrink-0">
        <button type="button" className={acao} onClick={onEditar} aria-label={`Editar ${meta.titulo}`} title="Editar">
          <EditIcon className="h-5 w-5" />
        </button>
        <button type="button" className={acao} onClick={iniciar} aria-label={`${emAndamento ? 'Continuar' : 'Iniciar'} ${meta.titulo}`} title={emAndamento ? 'Continuar' : 'Iniciar'}>
          {emAndamento ? <ClockIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" weight="fill" />}
        </button>
      </div>
    </li>
  );
};

const Fila: React.FC<{ studyPlanId: string }> = ({ studyPlanId }) => {
  const store = useMetasStore();
  const { hoje, minutosPorDia, precisaHoras, erro, ocupado, carregar, desfazerConclusao } = store;
  const [horasAbertas, setHorasAbertas] = useState(false);
  const [pausarAberto, setPausarAberto] = useState(false);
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

  const pausado = store.studyPlanId === studyPlanId ? pausadoDesde(store.pausas) : null;

  const [atual, ...restante] = deHoje;

  return (
    <>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold">Metas do dia</h2>
          {total > 0 && !pausado && (
            <div className="mt-1.5 flex items-center gap-3">
              <span className="shrink-0 text-[15px] text-muted-foreground">{concluidas.length} de {total} concluídas</span>
              <div className="hidden h-1.5 w-full max-w-40 overflow-hidden rounded-full sm:block bg-border">
                <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percentual}%` }} />
              </div>
            </div>
          )}
        </div>
        {minutosPorDia && !pausado && !erro && (
          <Button size="sm" variant="ghost" className="-mr-2" disabled={carregando} leftIcon={<PauseIcon className="h-4 w-4" />} onClick={() => setPausarAberto(true)} aria-label="Pausar plano">
            Pausar
          </Button>
        )}
        <Button size="sm" variant="ghost" disabled={carregando || erro} leftIcon={<ClockIcon className="h-4 w-4" />} onClick={() => setHorasAbertas(true)}>
          {precisaHoras || !minutosPorDia ? 'Minutos por dia' : capacidade ? `Hoje: ${formatarMinutos(capacidade)}` : 'Hoje: folga'}
        </Button>
      </div>

      {erro ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
          <p>Não foi possível carregar as metas do dia.</p>
          <Button size="sm" variant="outline" onClick={() => carregar(studyPlanId)}>Tentar de novo</Button>
        </div>
      ) : carregando ? (
        <div className="space-y-3" aria-label="Carregando metas">
          <Skeleton className="h-56 w-full rounded-3xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : pausado ? (
        <PlanoPausado desde={pausado} hoje={hoje} />
      ) : (
        <div className="space-y-3">
          {precisaHoras && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent p-5 text-accent-foreground">
              <p className="min-w-52 flex-1">Informe quantos minutos você estuda em cada dia para a fila ser planejada.</p>
              <Button size="sm" onClick={() => setHorasAbertas(true)}>Definir horas</Button>
            </div>
          )}
          {atual ? (
            <MetaAtual key={atual.id} meta={atual} hoje={hoje} onEditar={() => setEditando(atual)} />
          ) : (
            <div className="rounded-3xl bg-mata p-6 text-mata-foreground sm:p-8">
              <p className="font-display text-2xl font-bold">{concluidas.length > 0 ? 'Tudo concluído por hoje' : 'Nenhuma meta para hoje'}</p>
              <p className="mt-2 text-mata-foreground/80">
                {proximaData
                  ? `A próxima é em ${formatarData(proximaData)}.`
                  : 'Monte sua trilha da semana para gerar novas metas.'}
              </p>
            </div>
          )}
          {(restante.length > 0 || concluidas.length > 0) && (
            <div className="rounded-2xl border border-border bg-card px-3 py-1 sm:px-5">
              {restante.length > 0 && (
                <ul className="divide-y divide-border" aria-label="Depois">
                  {restante.map(meta => <LinhaMeta key={meta.id} meta={meta} hoje={hoje} onEditar={() => setEditando(meta)} />)}
                </ul>
              )}
              {concluidas.length > 0 && (
                <ul className={`divide-y divide-border ${restante.length ? 'border-t border-border' : ''}`} aria-label="Concluídas hoje">
                  {concluidas.map(meta => (
                    <li key={meta.id} className="flex items-center gap-3 py-2 sm:gap-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center text-success">
                        <CheckCircle2Icon className="h-6 w-6" weight="fill" />
                      </span>
                      <span className="min-w-0 flex-1 break-words text-muted-foreground line-through">{meta.titulo}</span>
                      <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => desfazerConclusao(meta.id)} aria-label={`Desfazer ${meta.titulo}`}>
                        Desfazer
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      <Modal isOpen={horasAbertas} onClose={() => setHorasAbertas(false)} size="md">
        {horasAbertas && <HorasModal onClose={() => setHorasAbertas(false)} />}
      </Modal>
      <Modal isOpen={pausarAberto} onClose={() => setPausarAberto(false)} size="sm">
        {pausarAberto && <PausarModal onClose={() => setPausarAberto(false)} />}
      </Modal>
      <Modal isOpen={!!editando} onClose={() => setEditando(null)} size="sm">
        {editando && <EditarModal key={editando.id} meta={editando} onClose={() => setEditando(null)} />}
      </Modal>
    </>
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
          <h2 className="mb-3 text-xl font-semibold">Metas do dia</h2>
          <Skeleton className="mb-3 h-56 w-full rounded-3xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </PremiumFeatureWrapper>
      ) : (
        <Fila studyPlanId={editalId} />
      )}
    </section>
  );
};

export default FilaMetas;
