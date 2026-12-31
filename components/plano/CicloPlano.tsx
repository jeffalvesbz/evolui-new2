import React, { useState } from 'react';
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useNavigate } from 'react-router-dom';
import { useCiclosStore } from '../../stores/useCiclosStore';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useEditalStore } from '../../stores/useEditalStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useSubscriptionStore } from '../../stores/useSubscriptionStore';
import { usePlanoDoDia } from '../../hooks/usePlanoDoDia';
import type { Ciclo, SessaoCiclo } from '../../types';
import { posicaoAposEdicao, type EtapaEditada } from '../../utils/ciclo';
import { formatarMinutos, mover } from '../../utils/planoCargo';
import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon, XIcon } from '../icons';
import PremiumFeatureWrapper from '../PremiumFeatureWrapper';
import { toast } from '../Sonner';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { Skeleton } from '../ui/Skeleton';

const TEMPOS = [15, 30, 45, 60, 75, 90, 120, 150, 180];
const opcoesTempo = (atual: number) =>
  [...new Set([...TEMPOS, atual])].sort((a, b) => a - b).map(m => ({ value: String(m), label: formatarMinutos(m) }));
const icone = 'flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 sm:w-11';

const Linha: React.FC<{
  etapa: EtapaEditada; numero: number; total: number; nome: string; proxima: boolean;
  onTempo: (minutos: number) => void; onMover: (passo: 1 | -1) => void; onTirar: () => void;
}> = ({ etapa, numero, total, nome, proxima, onTempo, onMover, onTirar }) => {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: etapa.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex flex-wrap items-center gap-x-1 border-b border-border bg-background py-1.5 sm:flex-nowrap ${isDragging ? 'relative z-10 shadow-lg' : ''}`}>
      <button type="button" {...attributes} {...listeners} aria-label={`Arrastar ${nome}, posição ${numero}`} className={`${icone} -ml-2 cursor-grab touch-none`}>
        <GripVerticalIcon className="h-5 w-5" />
      </button>
      <span className="w-7 shrink-0 text-muted-foreground">{numero}</span>
      <span className="min-w-0 flex-1 basis-[calc(100%-6rem)] break-words font-semibold sm:basis-0">
        {nome}
        {proxima && <span className="block text-base font-normal text-destructive">próxima</span>}
      </span>
      <span className="ml-auto flex shrink-0 items-center">
        <select aria-label={`Tempo de ${nome}, posição ${numero}`} value={etapa.minutos} onChange={e => onTempo(Number(e.target.value))} className="h-11 rounded-lg border border-border bg-input px-2">
          {opcoesTempo(etapa.minutos).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button type="button" aria-label={`Subir ${nome}, posição ${numero}`} disabled={numero === 1} onClick={() => onMover(-1)} className={icone}><ArrowUpIcon className="h-5 w-5" /></button>
        <button type="button" aria-label={`Descer ${nome}, posição ${numero}`} disabled={numero === total} onClick={() => onMover(1)} className={icone}><ArrowDownIcon className="h-5 w-5" /></button>
        <button type="button" aria-label={`Tirar ${nome}, posição ${numero}`} onClick={onTirar} className={`${icone} hover:text-destructive`}><XIcon className="h-5 w-5" /></button>
      </span>
    </li>
  );
};

const paraEditar = (ciclo: Ciclo | null): EtapaEditada[] =>
  (ciclo?.sessoes ?? []).map(s => ({ id: s.id, disciplinaId: s.disciplina_id, minutos: Math.max(1, Math.round(s.tempo_previsto / 60)) }));

const Editor: React.FC<{ ciclo: Ciclo | null; onSalvo: () => void }> = ({ ciclo, onSalvo }) => {
  const materias = useDisciplinasStore(state => state.disciplinas).filter(d => !d.is_deck_only);
  const { addCiclo, updateCiclo, setCicloAtivoId } = useCiclosStore();
  const [etapas, setEtapas] = useState(() => paraEditar(ciclo));
  const [mudou, setMudou] = useState(false);
  const [materiaId, setMateriaId] = useState('');
  const [minutos, setMinutos] = useState(60);
  const [salvando, setSalvando] = useState(false);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const originais = paraEditar(ciclo);
  const temPosicao = ciclo?.posicao !== undefined;
  const proxima = temPosicao && originais.length ? posicaoAposEdicao(originais, ciclo!.posicao! % originais.length, etapas) : -1;
  const trocar = (novas: EtapaEditada[]) => { setEtapas(novas); setMudou(true); };
  const nova = (disciplinaId: string, tempo: number): EtapaEditada => ({ id: crypto.randomUUID(), disciplinaId, minutos: tempo });
  const escolhida = materiaId || materias[0]?.id;

  if (materias.length === 0) return <p className="mt-8">Cadastre as matérias no Edital primeiro.</p>;

  const salvar = async () => {
    setSalvando(true);
    const sessoes = etapas.map((e, ordem) => ({ ordem, disciplina_id: e.disciplinaId, tempo_previsto: e.minutos * 60 })) as SessaoCiclo[];
    try {
      if (ciclo) await updateCiclo(ciclo.id, { sessoes, ...(temPosicao ? { posicao: Math.max(0, proxima) } : {}) });
      else setCicloAtivoId((await addCiclo({ nome: 'Ciclo', sessoes })).id);
      onSalvo();
    } catch (error) {
      console.error('Falha ao salvar o ciclo:', error);
      setSalvando(false);
    }
  };
  const aoSoltar = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    trocar(arrayMove(etapas, etapas.findIndex(e => e.id === active.id), etapas.findIndex(e => e.id === over.id)));
  };

  return (
    <div className="mt-8 max-w-3xl">
      {etapas.length === 0 ? (
        <div>
          <p className="max-w-prose">Comece com todas as suas matérias, 1h cada, e depois ajuste.</p>
          <Button className="mt-4" onClick={() => trocar(materias.filter(m => m.ativo !== false && m.topicos.length > 0).map(m => nova(m.id, 60)))}>Usar minhas matérias</Button>
        </div>
      ) : (
        <>
          <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={aoSoltar}
            accessibility={{ screenReaderInstructions: { draggable: 'Aperte espaço para pegar, setas para mover e espaço para soltar.' } }}>
            <SortableContext items={etapas.map(e => e.id)} strategy={verticalListSortingStrategy}>
              <ol className="border-t-2 border-foreground">
                {etapas.map((etapa, i) => (
                  <Linha key={etapa.id} etapa={etapa} numero={i + 1} total={etapas.length} proxima={i === proxima}
                    nome={materias.find(m => m.id === etapa.disciplinaId)?.nome ?? 'Matéria excluída'}
                    onTempo={tempo => trocar(etapas.map(e => (e.id === etapa.id ? { ...e, minutos: tempo } : e)))}
                    onMover={passo => trocar(mover(etapas, i, passo))}
                    onTirar={() => trocar(etapas.filter(e => e.id !== etapa.id))} />
                ))}
              </ol>
            </SortableContext>
          </DndContext>
          <p className="mt-3 text-muted-foreground">Uma volta completa leva {formatarMinutos(etapas.reduce((t, e) => t + e.minutos, 0))}.</p>
        </>
      )}
      <form className="mt-6 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); trocar([...etapas, nova(escolhida, minutos)]); }}>
        <Select id="ciclo-materia" label="Matéria" containerClassName="min-w-[200px] flex-1" value={escolhida} onChange={e => setMateriaId(e.target.value)} options={materias.map(m => ({ value: m.id, label: m.nome }))} />
        <Select id="ciclo-tempo" label="Tempo" containerClassName="w-28" value={String(minutos)} onChange={e => setMinutos(Number(e.target.value))} options={opcoesTempo(minutos)} />
        <Button type="submit" variant="outline">Pôr no fim</Button>
      </form>
      {mudou && (
        <div className="sticky bottom-20 z-20 mt-8 flex flex-wrap items-center gap-3 border-t-2 border-foreground bg-background py-4 lg:bottom-0">
          <Button loading={salvando} onClick={salvar}>Salvar ciclo</Button>
          <Button variant="ghost" disabled={salvando} onClick={() => { setEtapas(originais); setMudou(false); }}>Desfazer mudanças</Button>
        </div>
      )}
    </div>
  );
};

/** A ordem em que as matérias se repetem. */
const CicloPlano: React.FC = () => {
  const navigate = useNavigate();
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());
  const { ciclos, cicloAtivoId, setCicloAtivoId, loading } = useCiclosStore();
  const { carregar, ciclo: noPlano, loading: carregandoPlano, studyPlanId } = useMetasStore();
  const [versao, setVersao] = useState(0);
  usePlanoDoDia(bloqueado ? undefined : editalId);
  const guardado = ciclos.find(c => c.id === cicloAtivoId) ?? ciclos[0] ?? null;
  // A posição mais nova é a do plano: ele anda com o ciclo a cada dia
  const ciclo = guardado && noPlano?.id === guardado.id ? { ...guardado, posicao: noPlano.posicao } : guardado;
  const pronto = !loading && !carregandoPlano && studyPlanId === editalId;

  return (
    <div data-tutorial="ciclos-content" className="pt-4 text-[17px] lg:pt-10">
      <button type="button" className="link min-h-11" onClick={() => navigate('/planejamento')}>Voltar ao plano</button>
      <h1 className="titulo-tela mt-1">Ordem do ciclo</h1>
      <p className="mt-3 max-w-prose text-lg text-muted-foreground">
        O ciclo preenche o tempo livre de cada dia e continua de onde parou. Repita uma matéria para estudar mais dela.
      </p>
      {bloqueado ? (
        <PremiumFeatureWrapper isLocked requiredPlan="premium" feature="Monte seu ciclo de estudos"><Skeleton className="mt-8 h-64 w-full" /></PremiumFeatureWrapper>
      ) : !editalId ? (
        <p className="mt-8">Cadastre um edital primeiro.</p>
      ) : !pronto ? (
        <Skeleton className="mt-8 h-64 w-full" />
      ) : (
        <>
          {ciclos.length > 1 && (
            <Select id="ciclo-ativo" label="Ciclo em uso" containerClassName="mt-6 max-w-xs" value={ciclo?.id} onChange={e => { setCicloAtivoId(e.target.value); carregar(editalId); }}
              options={ciclos.map(c => ({ value: c.id, label: c.nome }))} />
          )}
          <Editor key={`${ciclo?.id}-${versao}`} ciclo={ciclo} onSalvo={async () => { await carregar(editalId); setVersao(v => v + 1); toast.success('Ciclo salvo.'); }} />
        </>
      )}
    </div>
  );
};

export default CicloPlano;
