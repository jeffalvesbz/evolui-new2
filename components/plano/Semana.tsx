import React, { useMemo, useState } from 'react';
import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type Active, type DragEndEvent } from '@dnd-kit/core';
import { cn } from '../../lib/utils';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { SEMANAS_PROJETADAS, useMetasStore } from '../../stores/useMetasStore';
import { addDaysISO } from '../../utils/dateUtils';
import { MODALIDADE_LABEL, emPausa, getSegundaISO, isMetaDeEstudo, pausadoDesde } from '../../utils/metasDiarias';
import { formatarMinutos } from '../../utils/planoCargo';
import { montarSemana, resumirSemana, type DiaDoPlano, type ItemSemana } from '../../utils/semana';
import { Numeros, TopoDaTela, corDoTipo } from '../estudar/pecas';
import { PlusIcon } from '../icons';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { AcrescentarModal, AtividadeModal } from './AtividadeModal';
import { diaRelativo, nomeDoDia, porExtenso } from './datas';

const Conteudo: React.FC<{ item: ItemSemana }> = ({ item }) => (
  <>
    <span className={cn('block break-words text-[17px] font-semibold leading-snug', item.feita && 'text-muted-foreground')}>{item.titulo}</span>
    {item.materia && <span className="mt-0.5 block break-words text-[15px] leading-snug text-muted-foreground">{item.materia}</span>}
    {item.meta?.presa && !item.feita && <span className="mt-0.5 block text-[15px] text-muted-foreground">presa neste dia</span>}
    <span className="mt-2 flex flex-wrap justify-between gap-x-2 text-[15px]">
      <span className={cn('font-semibold', corDoTipo(item.modalidade).texto)}>{MODALIDADE_LABEL[item.modalidade]}</span>
      <span>{item.feita ? 'feita' : formatarMinutos(item.minutos)}</span>
    </span>
  </>
);

const cartao = (item: ItemSemana) =>
  cn('block w-full rounded-xl border border-l-4 border-border px-3 py-2.5 text-left', corDoTipo(item.modalidade).borda, item.feita ? 'bg-muted' : 'bg-card');

const Atividade: React.FC<{ item: ItemSemana; arrastavel: boolean; onAbrir: (item: ItemSemana) => void }> = ({ item, arrastavel, onAbrir }) => {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: item.id, disabled: !arrastavel, data: { item } });
  if (item.feita) return <li className={cartao(item)}><Conteudo item={item} /></li>;
  return (
    <li>
      <button
        ref={setNodeRef}
        type="button"
        {...listeners}
        onClick={() => onAbrir(item)}
        className={cn(cartao(item), 'transition-colors hover:bg-muted [-webkit-touch-callout:none]', arrastavel && 'cursor-grab select-none', isDragging && 'opacity-30')}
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
  const ehHoje = dia.iso === hoje;
  const { setNodeRef, isOver } = useDroppable({ id: dia.iso, disabled: passou || pausado });
  const nome = nomeDoDia(dia.iso);
  return (
    <section ref={setNodeRef} aria-label={nome} className={cn('flex min-w-0 flex-col border-t-4 pt-2.5 xl:min-h-[420px]', ehHoje ? 'border-destructive' : 'border-foreground', isOver && 'bg-accent')}>
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <h2 className={cn('text-lg font-bold leading-tight', ehHoje && 'text-destructive', passou && 'text-muted-foreground')}>{ehHoje ? 'Hoje' : nome} {Number(dia.iso.slice(8))}</h2>
          <p className="text-base text-muted-foreground">
            {pausado ? 'Pausa' : dia.minutos ? formatarMinutos(dia.minutos) : folga ? 'Folga' : passou ? 'Sem atividade' : 'Livre'}
          </p>
        </div>
        {!passou && !pausado && (
          <button type="button" aria-label={`Acrescentar atividade em ${ehHoje ? 'hoje' : nome.toLowerCase()}`} onClick={() => onAcrescentar(dia.iso)}
            className="-mr-1.5 -mt-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-primary hover:bg-muted xl:w-8">
            <PlusIcon className="h-5 w-5" />
          </button>
        )}
      </div>
      <ul className="mt-3 flex flex-1 flex-col gap-2.5">
        {dia.itens.map(item => <Atividade key={item.id} item={item} arrastavel={arrastavel} onAbrir={onAbrir} />)}
      </ul>
    </section>
  );
};

const TIPOS: [string, string][] = [['Teoria', 'bg-teoria'], ['Questões', 'bg-questoes'], ['Revisão', 'bg-revisao']];

/** A semana do plano. Atividades a fazer mudam de dia arrastando ou pela janela que abre no toque. */
const Semana: React.FC = () => {
  const { metas, proximas, hoje, pausas, minutosPorDia, motorAtivo, ocupado, mover } = useMetasStore();
  const sessoes = useEstudosStore(state => state.sessoes);
  const [avanco, setAvanco] = useState(0);
  const [aberta, setAberta] = useState<ItemSemana | null>(null);
  const [novaEm, setNovaEm] = useState<string | null>(null);
  const [arrastada, setArrastada] = useState<ItemSemana | null>(null);
  const segunda = addDaysISO(getSegundaISO(hoje), avanco * 7);
  const dias = useMemo(() => montarSemana(metas, proximas, segunda), [metas, proximas, segunda]);
  const numeros = useMemo(() => {
    const resumo = resumirSemana(metas, proximas, sessoes, segunda);
    const somar = (campo: 'estudado' | 'planejado' | 'feitas' | 'faltam') => resumo.reduce((total, d) => total + d[campo], 0);
    const novas = dias.flatMap(d => d.itens).filter(i => isMetaDeEstudo(i.modalidade));
    const materias = new Set(novas.map(i => i.materia)).size;
    const atrasadas = metas.filter(m => m.status === 'pendente' && !m.presa && m.data_original < hoje).length;
    const horas = (minutos: number) => (minutos ? formatarMinutos(minutos) : '0h');
    return [
      { valor: horas(somar('estudado')), texto: `estudadas, ${horas(somar('planejado'))} no plano` },
      { valor: String(somar('feitas')), texto: `atividades feitas de ${somar('feitas') + somar('faltam')}` },
      { valor: String(materias), texto: materias === 1 ? 'matéria com teoria' : 'matérias com teoria' },
      { valor: String(atrasadas), texto: atrasadas === 1 ? 'atrasada' : 'atrasadas', alerta: atrasadas > 0 },
    ];
  }, [metas, proximas, sessoes, segunda, dias, hoje]);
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

  return (
    <div data-tutorial="planejamento-content">
      <TopoDaTela
        titulo="Minha semana"
        texto={<p><span aria-live="polite">{porExtenso(segunda)} a {porExtenso(addDaysISO(segunda, 6))}.</span></p>}
      >
        <Button variant="outline" disabled={avanco === 0} onClick={() => setAvanco(avanco - 1)}>Semana anterior</Button>
        <Button variant="outline" disabled={avanco === SEMANAS_PROJETADAS - 1} onClick={() => setAvanco(avanco + 1)}>Próxima semana</Button>
        {!parado && <Button onClick={() => setNovaEm(avanco === 0 ? hoje : segunda)}>Acrescentar atividade</Button>}
      </TopoDaTela>
      <Numeros className="mt-6" itens={numeros} />
      <ul aria-label="Cores" className="mb-4 mt-6 flex flex-wrap gap-x-5 gap-y-1 text-base">
        {TIPOS.map(([nome, cor]) => <li key={nome} className="flex items-center gap-2"><span aria-hidden="true" className={`h-3 w-3 rounded-[3px] ${cor}`} />{nome}</li>)}
        {arrastavel && <li className="text-muted-foreground">Arraste para trocar de dia. No celular, segure ou toque.</li>}
      </ul>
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
        <div className="grid gap-x-3 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {dias.map(dia => (
            <Dia key={dia.iso} dia={dia} hoje={hoje} pausado={dia.iso >= hoje && (parado || emPausa(pausas, dia.iso))} folga={!minutosPorDia?.[dia.dia]}
              arrastavel={arrastavel} onAbrir={setAberta} onAcrescentar={setNovaEm} />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {arrastada && <div className={cn(cartao(arrastada), 'cursor-grabbing shadow-lg ring-2 ring-foreground')}><Conteudo item={arrastada} /></div>}
        </DragOverlay>
      </DndContext>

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
