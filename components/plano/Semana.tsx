import React, { useMemo, useState } from 'react';
import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type Active, type DragEndEvent } from '@dnd-kit/core';
import { SEMANAS_PROJETADAS, useMetasStore } from '../../stores/useMetasStore';
import { addDaysISO } from '../../utils/dateUtils';
import { MODALIDADE_LABEL, emPausa, getSegundaISO, pausadoDesde } from '../../utils/metasDiarias';
import { formatarMinutos } from '../../utils/planoCargo';
import { montarSemana, type DiaDoPlano, type ItemSemana } from '../../utils/semana';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '../icons';
import { Modal } from '../ui/BaseModal';
import { AcrescentarModal, AtividadeModal } from './AtividadeModal';
import { diaRelativo, nomeDoDia, porExtenso } from './datas';

const detalhe = (item: ItemSemana) =>
  [item.materia, item.modalidade !== 'teoria' && MODALIDADE_LABEL[item.modalidade].toLowerCase(), formatarMinutos(item.minutos)].filter(Boolean).join(', ');

const Conteudo: React.FC<{ item: ItemSemana }> = ({ item }) => (
  <>
    <span aria-hidden="true" className={`mt-[7px] h-3 w-3 shrink-0 rounded-full border-2 ${item.feita ? 'border-primary bg-primary' : 'border-marca'}`} />
    <span className="min-w-0">
      <span className="block break-words font-semibold leading-snug">{item.titulo}</span>
      <span className="block text-base text-muted-foreground">
        {detalhe(item)}{item.meta?.presa && !item.feita && ', presa neste dia'}
      </span>
    </span>
  </>
);

const Atividade: React.FC<{ item: ItemSemana; arrastavel: boolean; onAbrir: (item: ItemSemana) => void }> = ({ item, arrastavel, onAbrir }) => {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: item.id, disabled: !arrastavel, data: { item } });
  if (item.feita) {
    return <li className="flex gap-2.5 py-1.5"><Conteudo item={item} /><span className="sr-only">, feita</span></li>;
  }
  return (
    <li>
      <button
        ref={setNodeRef}
        type="button"
        {...listeners}
        onClick={() => onAbrir(item)}
        className={`flex min-h-11 w-full gap-2.5 rounded py-1.5 text-left hover:bg-muted [-webkit-touch-callout:none] ${arrastavel ? 'cursor-grab select-none' : ''} ${isDragging ? 'opacity-30' : ''}`}
      >
        <Conteudo item={item} />
      </button>
    </li>
  );
};

const Dia: React.FC<{
  dia: DiaDoPlano; hoje: string; pausado: boolean; folga: boolean; arrastavel: boolean;
  onAbrir: (item: ItemSemana) => void; onAcrescentar: (iso: string) => void;
}> = ({ dia, hoje, pausado, folga, arrastavel, onAbrir, onAcrescentar }) => {
  const passou = dia.iso < hoje;
  const { setNodeRef, isOver } = useDroppable({ id: dia.iso, disabled: passou || pausado });
  const nome = nomeDoDia(dia.iso);
  return (
    <section ref={setNodeRef} aria-label={nome} className={`flex flex-col gap-x-8 gap-y-2 border-b border-border py-4 sm:flex-row ${isOver ? 'bg-accent' : ''}`}>
      <div className="flex shrink-0 items-start justify-between sm:w-[150px]">
        <div>
          <h2 className={`text-[21px] font-bold leading-tight ${dia.iso === hoje ? 'text-destructive' : passou ? 'text-muted-foreground' : ''}`}>
            {dia.iso === hoje ? 'Hoje' : nome}
          </h2>
          <p className="text-base text-muted-foreground">
            {pausado ? 'Pausa' : dia.minutos ? formatarMinutos(dia.minutos) : folga ? 'Folga' : passou ? '' : 'Livre'}
          </p>
        </div>
        {!passou && !pausado && (
          <button type="button" aria-label={`Acrescentar atividade em ${dia.iso === hoje ? 'hoje' : nome.toLowerCase()}`} onClick={() => onAcrescentar(dia.iso)}
            className="-mt-2 flex h-11 w-11 items-center justify-center rounded-full text-primary hover:bg-muted">
            <PlusIcon className="h-5 w-5" />
          </button>
        )}
      </div>
      <ul className="grid min-w-0 flex-1 content-start gap-x-7 gap-y-1 [grid-template-columns:repeat(auto-fill,minmax(230px,1fr))]">
        {dia.itens.map(item => <Atividade key={item.id} item={item} arrastavel={arrastavel} onAbrir={onAbrir} />)}
      </ul>
    </section>
  );
};

/** A semana do plano. Atividades a fazer mudam de dia arrastando ou pela janela que abre no toque. */
const Semana: React.FC = () => {
  const { metas, proximas, hoje, pausas, minutosPorDia, motorAtivo, ocupado, mover } = useMetasStore();
  const [avanco, setAvanco] = useState(0);
  const [aberta, setAberta] = useState<ItemSemana | null>(null);
  const [novaEm, setNovaEm] = useState<string | null>(null);
  const [arrastada, setArrastada] = useState<ItemSemana | null>(null);
  const segunda = addDaysISO(getSegundaISO(hoje), avanco * 7);
  const dias = useMemo(() => montarSemana(metas, proximas, segunda), [metas, proximas, segunda]);
  const parado = pausadoDesde(pausas) !== null;
  const arrastavel = motorAtivo && !parado && !ocupado;
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } })
  );

  const soltar = ({ active, over }: DragEndEvent) => {
    setArrastada(null);
    const item = active.data.current?.item as ItemSemana | undefined;
    const destino = over && String(over.id);
    if (!item || !destino || destino === (item.meta?.data_planejada ?? item.atividade?.data)) return;
    mover(item.meta ? [item.meta.id] : [], item.atividade ? [item.atividade] : [], destino);
  };
  const tituloDe = (active: Active) => (active.data.current?.item as ItemSemana).titulo;
  const titulo = avanco === 0 ? 'Esta semana' : avanco === 1 ? 'Próxima semana' : 'Semana';
  const botao = 'flex h-11 w-11 items-center justify-center rounded-full hover:bg-muted disabled:opacity-30';

  return (
    <div data-tutorial="planejamento-content" className="mt-9">
      <div className="mb-3 flex items-center gap-1">
        <button type="button" className={`${botao} -ml-3`} aria-label="Semana anterior" disabled={avanco === 0} onClick={() => setAvanco(avanco - 1)}><ChevronLeftIcon className="h-5 w-5" /></button>
        <p aria-live="polite"><span className="font-bold">{titulo}</span> <span className="text-muted-foreground">{porExtenso(segunda, 'd MMM').replace('.', '')} a {porExtenso(addDaysISO(segunda, 6), 'd MMM').replace('.', '')}</span></p>
        <button type="button" className={botao} aria-label="Próxima semana" disabled={avanco === SEMANAS_PROJETADAS - 1} onClick={() => setAvanco(avanco + 1)}><ChevronRightIcon className="h-5 w-5" /></button>
      </div>
      <DndContext
        sensors={sensores}
        collisionDetection={pointerWithin}
        onDragStart={e => setArrastada(e.active.data.current?.item as ItemSemana)}
        onDragCancel={() => setArrastada(null)}
        onDragEnd={soltar}
        accessibility={{
          screenReaderInstructions: { draggable: '' },
          announcements: {
            onDragStart: ({ active }) => `Movendo ${tituloDe(active)}.`,
            onDragOver: ({ over }) => (over ? `${diaRelativo(String(over.id), hoje)}.` : undefined),
            onDragEnd: ({ active, over }) => (over ? `${tituloDe(active)} em ${diaRelativo(String(over.id), hoje)}.` : 'Nada mudou.'),
            onDragCancel: () => 'Nada mudou.',
          },
        }}
      >
        <div className="border-t-2 border-foreground">
          {dias.map(dia => (
            <Dia key={dia.iso} dia={dia} hoje={hoje} pausado={dia.iso >= hoje && (parado || emPausa(pausas, dia.iso))} folga={!minutosPorDia?.[dia.dia]}
              arrastavel={arrastavel} onAbrir={setAberta} onAcrescentar={setNovaEm} />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {arrastada && <div className="flex cursor-grabbing gap-2.5 rounded bg-card p-3 shadow-lg ring-2 ring-foreground"><Conteudo item={arrastada} /></div>}
        </DragOverlay>
      </DndContext>
      {motorAtivo && !parado && <p className="mt-4 text-base text-muted-foreground">Arraste uma atividade para outro dia e ela fica lá. No celular, segure ou toque nela.</p>}

      <Modal isOpen={!!aberta} onClose={() => setAberta(null)} size="md">
        {aberta && <AtividadeModal key={aberta.id} item={aberta} onClose={() => setAberta(null)} />}
      </Modal>
      <Modal isOpen={!!novaEm} onClose={() => setNovaEm(null)} size="md">
        {novaEm && <AcrescentarModal dia={novaEm} onClose={() => setNovaEm(null)} />}
      </Modal>
    </div>
  );
};

export default Semana;
