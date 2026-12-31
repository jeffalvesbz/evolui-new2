import React, { useState } from 'react';
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '../../lib/utils';
import { useCiclosStore } from '../../stores/useCiclosStore';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useModalStore } from '../../stores/useModalStore';
import type { Disciplina, EtapaEstudo, SessaoCiclo, Topico } from '../../types';
import { ETAPAS, alternarEtapa, etapasLigadas, ordenarAssuntos } from '../../utils/motorCiclo';
import { formatarMinutos, lerLista } from '../../utils/planoCargo';
import { ChevronDownIcon, GripVerticalIcon } from '../icons';
import { toast } from '../Sonner';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import ModalSimples, { BotaoConfirmar } from './ModalSimples';

const ETAPA_LABEL: Record<EtapaEstudo, string> = { teoria: 'Estudar', questao: 'Questões', revisao: 'Revisar' };
const TEMPOS = [30, 45, 60, 75, 90, 120, 150, 180];

const BotoesDeEtapa: React.FC<{ ligadas: EtapaEstudo[]; onMudar: (etapa: EtapaEstudo) => void; disabled?: boolean }> = ({ ligadas, onMudar, disabled }) => (
  <div className="flex flex-wrap gap-2">
    {ETAPAS.map(etapa => (
      <button key={etapa} type="button" disabled={disabled} aria-pressed={ligadas.includes(etapa)} onClick={() => onMudar(etapa)}
        className={cn('min-h-11 rounded-full border-2 px-4 text-base font-semibold disabled:opacity-50', ligadas.includes(etapa) ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground')}>
        {ETAPA_LABEL[etapa]}
      </button>
    ))}
  </div>
);

const Etapas: React.FC<{ ligadas: EtapaEstudo[]; onMudar: (etapa: EtapaEstudo) => void; ajuda: string; disabled?: boolean }> = ({ ajuda, ...props }) => (
  <fieldset>
    <legend className="mb-2 text-base font-medium">O que entra no plano</legend>
    <BotoesDeEtapa {...props} />
    <p className="mt-2 text-base text-muted-foreground">{ajuda}</p>
  </fieldset>
);

const recarregarFila = () => {
  const { studyPlanId, carregar } = useMetasStore.getState();
  return studyPlanId ? carregar(studyPlanId) : undefined;
};

/** Põe os assuntos da lista na matéria, na ordem, sem repetir os que já existem. Devolve os que não entraram. */
export const incluirAssuntos = async (materia: Disciplina, lista: string): Promise<{ incluidos: number; faltam: string[] }> => {
  const novos = lerLista(lista, materia.topicos.map(t => ({ nome: t.titulo })));
  for (const [i, titulo] of novos.entries()) {
    try {
      await useDisciplinasStore.getState().addTopico(materia.id, { titulo, concluido: false, nivelDificuldade: 'desconhecido', ultimaRevisao: null, proximaRevisao: null });
    } catch {
      return { incluidos: i, faltam: novos.slice(i) };
    }
  }
  return { incluidos: novos.length, faltam: [] };
};

/** Tempo de cada vez da matéria no ciclo. Vazio se ela não está nele. */
export const temposNoCiclo = (materiaId: string, etapas: { disciplinaId: string; minutos: number }[] = []) =>
  [...new Set(etapas.filter(e => e.disciplinaId === materiaId).map(e => e.minutos))].sort((a, b) => a - b);

const mudarTempoNoCiclo = async (materiaId: string, minutos: number) => {
  const ciclo = useMetasStore.getState().ciclo;
  if (!ciclo) return;
  const sessoes = ciclo.etapas.map((e, ordem) => ({
    ordem, disciplina_id: e.disciplinaId, tempo_previsto: (e.disciplinaId === materiaId ? minutos : e.minutos) * 60,
  })) as SessaoCiclo[];
  await useCiclosStore.getState().updateCiclo(ciclo.id, { sessoes, posicao: ciclo.posicao });
};

const LinhaAssunto: React.FC<{ materia: Disciplina; assunto: Topico; numero: number }> = ({ materia, assunto, numero }) => {
  const { alterarAssunto, ocupado } = useMetasStore();
  const [aberto, setAberto] = useState(false);
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: assunto.id });
  const daMateria = etapasLigadas(materia);
  const ligadas = etapasLigadas(materia, assunto);
  const parada = daMateria.length === 0;
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn('border-b border-border bg-card', isDragging && 'relative z-10 shadow-lg')}>
      <div className="flex items-center gap-1">
        <button type="button" {...attributes} {...listeners} aria-label={`Arrastar ${assunto.titulo}, posição ${numero}`} className="-ml-2 flex h-11 w-9 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground">
          <GripVerticalIcon className="h-5 w-5" />
        </button>
        <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-1.5">
          <input type="checkbox" className="h-6 w-6 shrink-0 accent-primary" checked={ligadas.length > 0} disabled={ocupado || parada} onChange={() => alterarAssunto(materia.id, assunto.id, { ativo: ligadas.length === 0 })} />
          <span className="min-w-0 break-words">{assunto.titulo}</span>
        </label>
        <button type="button" aria-expanded={aberto} aria-label={`Etapas de ${assunto.titulo}`} disabled={parada} onClick={() => setAberto(!aberto)} className="flex h-11 w-11 shrink-0 items-center justify-center disabled:opacity-30">
          <ChevronDownIcon className={cn('h-5 w-5 transition-transform', aberto && 'rotate-180')} />
        </button>
      </div>
      {aberto && (
        <div className="pb-3 pl-8">
          <BotoesDeEtapa ligadas={ligadas} disabled={ocupado} onMudar={etapa => alterarAssunto(materia.id, assunto.id, alternarEtapa(ligadas, etapa, daMateria))} />
        </div>
      )}
    </li>
  );
};

/** Quais assuntos entram no plano, em que ordem e com quais etapas. */
const Assuntos: React.FC<{ materia: Disciplina }> = ({ materia }) => {
  const { reordenarAssuntos, ocupado } = useMetasStore();
  const [arrastado, setArrastado] = useState<string[] | null>(null);
  const daMateria: Topico[] = ordenarAssuntos(materia.topicos);
  // Enquanto a nova ordem é gravada, a lista já aparece como a pessoa soltou
  const assuntos = arrastado ? arrastado.flatMap(id => daMateria.filter(t => t.id === id)) : daMateria;
  const ids: string[] = assuntos.map(t => t.id);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const aoSoltar = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id || ocupado) return;
    const nova = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    setArrastado(nova);
    await reordenarAssuntos(materia.id, nova);
    setArrastado(null);
  };
  return (
    <fieldset>
      <legend className="text-base font-medium">Assuntos</legend>
      <p className="mb-2 mt-1 text-base text-muted-foreground">Desmarque o que não cai na sua prova e arraste para mudar a ordem de estudo. Vale na hora.</p>
      <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={aoSoltar}
        accessibility={{ screenReaderInstructions: { draggable: 'Aperte espaço para pegar, setas para mover e espaço para soltar.' } }}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className="border-t-2 border-foreground">
            {assuntos.map((t, i) => <LinhaAssunto key={t.id} materia={materia} assunto={t} numero={i + 1} />)}
          </ol>
        </SortableContext>
      </DndContext>
    </fieldset>
  );
};

export const MateriaModal: React.FC<{ materia: Disciplina | null; onClose: () => void }> = ({ materia, onClose }) => {
  const { addDisciplina, updateDisciplina, removeDisciplina } = useDisciplinasStore();
  const { motorAtivo, alterarMateria, ocupado, ciclo } = useMetasStore();
  const [nome, setNome] = useState(materia?.nome ?? '');
  const [lista, setLista] = useState('');
  const [tempo, setTempo] = useState('');
  const [salvando, setSalvando] = useState(false);
  const ligadas = materia ? etapasLigadas(materia) : ETAPAS;
  const tempos = materia ? temposNoCiclo(materia.id, ciclo?.etapas) : [];

  const salvar = async () => {
    setSalvando(true);
    try {
      if (materia && nome.trim() !== materia.nome) await updateDisciplina(materia.id, { nome: nome.trim() });
      if (materia && tempo) await mudarTempoNoCiclo(materia.id, Number(tempo));
      const alvo = materia ?? (await addDisciplina({ nome: nome.trim(), anotacoes: '', topicos: [] }));
      const { faltam } = await incluirAssuntos(alvo, lista);
      await recarregarFila();
      if (faltam.length && materia) {
        // O que já entrou sai da caixa: salvar de novo só completa
        setLista(faltam.join('\n'));
        return;
      }
      if (!faltam.length) toast.success(materia ? 'Matéria salva.' : 'Matéria adicionada.');
      onClose();
    } catch (error) {
      // As stores já avisaram na tela
      console.error('Falha ao salvar a matéria:', error);
    } finally {
      setSalvando(false);
    }
  };
  const excluir = async () => {
    setSalvando(true);
    try {
      await removeDisciplina(materia!.id);
      await recarregarFila();
      onClose();
    } catch {
      setSalvando(false);
    }
  };
  return (
    <ModalSimples titulo={materia ? materia.nome : 'Nova matéria'} onClose={onClose} onEnviar={salvar} enviar="Salvar" desativado={!nome.trim()} ocupado={salvando || ocupado}
      extra={materia && <BotaoConfirmar texto="Excluir matéria" confirmar="Excluir com os assuntos e estudos?" disabled={salvando} onConfirmar={excluir} />}>
      <Input id="materia-nome" label="Nome" value={nome} onChange={e => setNome(e.target.value)} />
      {materia && motorAtivo && (
        <Etapas ligadas={ligadas} disabled={ocupado} onMudar={etapa => alterarMateria(materia.id, alternarEtapa(ligadas, etapa))}
          ajuda={ligadas.length ? 'Vale na hora, para todos os assuntos da matéria.' : 'Fora do plano. Nada desta matéria entra na sua fila.'} />
      )}
      {tempos.length > 0 && (
        <Select id="materia-tempo" label="Teoria por vez" value={tempo || String(tempos[0])} onChange={e => setTempo(e.target.value)}
          helperText="Menos tempo passa mais rápido pelos assuntos. Vale para os próximos que entrarem na fila."
          options={[...new Set([...TEMPOS, ...tempos])].sort((a, b) => a - b).map(m => ({ value: String(m), label: formatarMinutos(m) }))} />
      )}
      {materia && motorAtivo && materia.topicos.length > 0 && <Assuntos materia={materia} />}
      <label className="block text-base font-medium">
        {materia ? 'Novos assuntos, um por linha' : 'Assuntos, um por linha'}
        <textarea rows={materia ? 3 : 6} value={lista} onChange={e => setLista(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-input px-3 py-2.5 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
      </label>
    </ModalSimples>
  );
};

export const AssuntoModal: React.FC<{ materia: Disciplina; assunto: Topico; onClose: () => void }> = ({ materia, assunto, onClose }) => {
  const { motorAtivo, alterarAssunto, reverAssuntos, ocupado } = useMetasStore();
  const removeTopico = useDisciplinasStore(state => state.removeTopico);
  const abrirRevisoes = useModalStore(state => state.openAgendarRevisoesModal);
  const [titulo, setTitulo] = useState(assunto.titulo);
  const [excluindo, setExcluindo] = useState(false);
  const daMateria = etapasLigadas(materia);
  const ligadas = etapasLigadas(materia, assunto);

  const salvar = async () => {
    if (titulo.trim() === assunto.titulo || (await alterarAssunto(materia.id, assunto.id, { titulo: titulo.trim() }))) onClose();
  };
  const excluir = async () => {
    setExcluindo(true);
    try {
      await removeTopico(materia.id, assunto.id);
      await recarregarFila();
      onClose();
    } catch {
      setExcluindo(false);
    }
  };
  return (
    <ModalSimples titulo={assunto.titulo} onClose={onClose} onEnviar={salvar} enviar="Salvar" desativado={!titulo.trim()} ocupado={ocupado || excluindo}
      extra={<BotaoConfirmar texto="Excluir assunto" confirmar="Excluir com os estudos dele?" disabled={excluindo} onConfirmar={excluir} />}>
      <p className="text-muted-foreground">{materia.nome}</p>
      <Input id="assunto-nome" label="Nome" value={titulo} onChange={e => setTitulo(e.target.value)} />
      {motorAtivo && (
        <Etapas ligadas={ligadas} disabled={ocupado || daMateria.length === 0} onMudar={etapa => alterarAssunto(materia.id, assunto.id, alternarEtapa(ligadas, etapa, daMateria))}
          ajuda={daMateria.length === 0 ? 'A matéria inteira está fora do plano.' : ligadas.length ? 'Vale na hora, só para este assunto.' : 'Fora do plano.'} />
      )}
      {assunto.concluido && (
        <div className="flex flex-wrap gap-x-6">
        <button type="button" className="link min-h-11" disabled={ocupado} onClick={async () => { if (await reverAssuntos([assunto.id], true)) onClose(); }}>Estudar de novo</button>
        <button type="button" className="link min-h-11" onClick={() => { onClose(); abrirRevisoes({ disciplinaId: materia.id, disciplinaNome: materia.nome, topicoId: assunto.id, topicoNome: assunto.titulo }); }}>
          Agendar revisões
        </button>
        </div>
      )}
    </ModalSimples>
  );
};

/** Cola uma lista de assuntos em uma matéria que já existe. */
export const ImportarModal: React.FC<{ materias: Disciplina[]; onClose: () => void }> = ({ materias, onClose }) => {
  const [materiaId, setMateriaId] = useState(materias[0].id);
  const [lista, setLista] = useState('');
  const [salvando, setSalvando] = useState(false);
  const importar = async () => {
    setSalvando(true);
    const materia = materias.find(m => m.id === materiaId)!;
    const { incluidos, faltam } = await incluirAssuntos(materia, lista);
    await recarregarFila();
    setSalvando(false);
    if (faltam.length) return setLista(faltam.join('\n'));
    toast.success(incluidos === 0 ? `${materia.nome} já tinha todos.` : incluidos === 1 ? '1 assunto importado.' : `${incluidos} assuntos importados.`);
    onClose();
  };
  return (
    <ModalSimples titulo="Importar assuntos" onClose={onClose} onEnviar={importar} enviar="Importar" desativado={!lista.trim()} ocupado={salvando}>
      <Select id="importar-materia" label="Matéria" value={materiaId} onChange={e => setMateriaId(e.target.value)} options={materias.map(m => ({ value: m.id, label: m.nome }))} />
      <label className="block text-base font-medium">
        Assuntos, um por linha
        <textarea rows={8} value={lista} onChange={e => setLista(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-input px-3 py-2.5 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
      </label>
      <p className="text-base text-muted-foreground">Cole direto do edital. Os que a matéria já tem não se repetem.</p>
    </ModalSimples>
  );
};
