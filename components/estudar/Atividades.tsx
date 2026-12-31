import React, { useMemo, useState } from 'react';
import { cn } from '../../lib/utils';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useRevisoesStore } from '../../stores/useRevisoesStore';
import { useUiStore } from '../../stores/useUiStore';
import { orientacaoDaMeta, type MetaDiaria } from '../../utils/metasDiarias';
import { formatarMinutos } from '../../utils/planoCargo';
import { acertosDe, diaDaSessao, historicoDoAssunto } from '../../utils/resumos';
import { itemDaMeta } from '../../utils/semana';
import { AdiantarModal, HorasModal, PausarModal } from '../ModaisPlano';
import { AtividadeModal } from '../plano/AtividadeModal';
import { porExtenso } from '../plano/datas';
import { Card } from '../shadcn/card';
import { Progress } from '../shadcn/progress';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import AvisoDoDia from './AvisoDoDia';
import AvisoDoPlano from './AvisoDoPlano';
import { iniciarMeta } from './iniciarMeta';
import { Etiqueta, Numeros, TopoDaTela } from './pecas';
import { useDia } from './useDia';

const BOTAO_LINK = 'inline-flex min-h-11 items-center rounded-full border-2 border-foreground px-5 font-semibold transition-colors hover:bg-muted';

const Atividade: React.FC<{ meta: MetaDiaria; numero: number; hoje: string; atual: boolean; onEditar: () => void }> = ({ meta, numero, hoje, atual, onEditar }) => {
  const sessoes = useEstudosStore(state => state.sessoes);
  const emAndamento = useEstudosStore(state => state.sessaoAtual?.metaId === meta.id);
  const minutosPomodoro = useEstudosStore(state => Math.round(state.pomodoroSettings.work / 60));
  const concluir = useUiStore(state => state.openMetaModal);
  const { desfazerConclusao, ocupado, cadernos } = useMetasStore();
  const propria = useMetasStore(state => (meta.chave_origem ? state.orientacoes[meta.chave_origem] : undefined));
  const { caderno, dica, link } = orientacaoDaMeta(meta, propria, cadernos);
  const feita = meta.status === 'concluida';

  const detalhes = useMemo(() => {
    if (feita) {
      const doDia = meta.sessao_id ? acertosDe(sessoes.filter(s => s.id === meta.sessao_id)) : null;
      return doDia ? [`${doDia.questoes === 1 ? '1 questão' : `${doDia.questoes} questões`}, ${doDia.porcentagem}% de acertos`] : [];
    }
    const { minutos, acertos, diasDesdeUltimo } = historicoDoAssunto(sessoes, meta.topico_id, hoje);
    return [
      meta.modalidade === 'revisao' && diasDesdeUltimo ? `estudado há ${diasDesdeUltimo === 1 ? '1 dia' : `${diasDesdeUltimo} dias`}` : '',
      meta.modalidade !== 'revisao' && minutos ? `${formatarMinutos(minutos)} já estudados` : '',
      acertos !== null ? `${acertos}% de acertos` : '',
      meta.data_original > hoje ? 'adiantada' : '',
    ].filter(Boolean);
  }, [feita, meta, sessoes, hoje]);

  return (
    <Card as="li" aria-current={atual ? 'step' : undefined} className={cn('flex gap-3.5 px-4 py-4 sm:gap-4 sm:px-[22px] sm:py-[18px]', atual && 'border-2 border-foreground')}>
      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 font-bold tabular-nums ${feita ? 'border-primary bg-primary text-primary-foreground' : 'border-destructive text-destructive'}`}
      >
        {numero}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className={cn('min-w-0 break-words font-bold leading-tight', atual ? 'text-2xl sm:text-[26px]' : 'text-xl')}>{meta.titulo}</h2>
          <span className="shrink-0 font-semibold">{formatarMinutos(meta.minutos)}</span>
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-muted-foreground">
          <Etiqueta modalidade={meta.modalidade} />
          {meta.disciplina_nome && <span>{meta.disciplina_nome}</span>}
          {detalhes.map(texto => <span key={texto}>{texto}</span>)}
          {!feita && !meta.presa && meta.data_original < hoje && (
            <span className="font-semibold text-destructive">atrasada desde {porExtenso(meta.data_original, 'dd/MM')}</span>
          )}
        </p>
        {feita ? (
          <p className="-mb-2 flex items-center gap-2.5 text-muted-foreground">
            Feita.
            <button type="button" className="link min-h-11" disabled={ocupado} aria-label={`Desfazer ${meta.titulo}`} onClick={() => desfazerConclusao(meta.id)}>Desfazer</button>
          </p>
        ) : (
          <>
            {dica && <p className="mt-2.5 max-w-prose whitespace-pre-line break-words">{dica}</p>}
            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              <Button variant={atual ? 'primary' : 'outline'} className="!min-h-11 !px-5" aria-label={`${emAndamento ? 'Continuar' : 'Começar'} ${meta.titulo}`} onClick={() => iniciarMeta(meta)}>
                {emAndamento ? 'Continuar' : 'Começar'}
              </Button>
              {caderno && <a href={caderno} target="_blank" rel="noopener noreferrer" className={BOTAO_LINK}>Abrir caderno</a>}
              {link && <a href={link} target="_blank" rel="noopener noreferrer" className={BOTAO_LINK}>Abrir material</a>}
              {!emAndamento && <button type="button" className={BOTAO_LINK} aria-label={`Pomodoro ${minutosPomodoro} min ${meta.titulo}`} onClick={() => iniciarMeta(meta, 'pomodoro')}>Pomodoro<span className="hidden sm:inline">&nbsp;{minutosPomodoro} min</span></button>}
              <button type="button" className={BOTAO_LINK} aria-label={`Já fiz ${meta.titulo}`} onClick={() => concluir(meta.id)}>Já fiz</button>
              <button type="button" className="link min-h-11 px-2" aria-label={`Mudar ${meta.titulo}`} onClick={onEditar}>Mudar</button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
};

const Atividades: React.FC<{ setActiveView: (view: string) => void }> = ({ setActiveView }) => {
  const dia = useDia();
  const { estado, hoje, lista, faltam, proximo, resumo, capacidade, dataDeHoje, podeAdiantar, nadaPlanejado } = dia;
  const sessoes = useEstudosStore(state => state.sessoes);
  const revisoes = useRevisoesStore(state => state.revisoes);
  const metas = useMetasStore(state => state.metas);
  const abrirEstudoAvulso = useUiStore(state => state.openEstudoAvulso);
  const [modal, setModal] = useState<'horas' | 'pausar' | 'adiantar' | null>(null);
  const [editando, setEditando] = useState<MetaDiaria | null>(null);
  const fechar = () => setModal(null);

  if (estado !== 'pronto') return <div className="text-[17px]"><AvisoDoDia dia={dia} /></div>;

  const passa = capacidade && faltam.length ? resumo.minutosTotal - capacidade : 0;
  const questoesHoje = acertosDe(sessoes.filter(s => diaDaSessao(s) === hoje));
  // As que nasceram fora do plano não estão na lista do dia
  const naFila = new Set(metas.map(m => m.revisao_id));
  const revisoesFora = revisoes.filter(r => r.status !== 'concluida' && r.data_prevista.slice(0, 10) <= hoje && !naFila.has(r.id)).length;

  return (
    <div className="text-[17px]">
      <AvisoDoPlano />
      <TopoDaTela
        titulo="Atividades de hoje"
        texto={
          <>
            <p>
              {dataDeHoje}.{' '}
              {resumo.total
                ? `${resumo.feitas} de ${resumo.total} ${resumo.total === 1 ? 'feita' : 'feitas'}, ${resumo.minutosFeitos ? formatarMinutos(resumo.minutosFeitos) : '0h'} de ${formatarMinutos(resumo.minutosTotal)}.`
                : capacidade ? 'Nada para hoje.' : 'Seu dia de folga.'}
            </p>
            {passa > 0 && <p className="text-destructive">Passa {formatarMinutos(passa)} do tempo que você reservou.</p>}
          </>
        }
      >
        {podeAdiantar && proximo && <Button variant={faltam.length ? 'outline' : 'primary'} onClick={() => setModal('adiantar')}>Adiantar {proximo.nome}</Button>}
        <Button variant="outline" onClick={abrirEstudoAvulso}>Estudei outra coisa</Button>
      </TopoDaTela>

      {resumo.total > 0 && (
        <>
          <Progress value={(resumo.minutosFeitos / resumo.minutosTotal) * 100} aria-label="Tempo de hoje já feito" className="mt-5 h-3.5 rounded-[4px]" indicatorClassName="rounded-[4px]" />
          <Numeros
            className="mt-6"
            itens={[
              { valor: String(resumo.materias), texto: resumo.materias === 1 ? 'matéria hoje' : 'matérias hoje' },
              { valor: resumo.minutosTotal > resumo.minutosFeitos ? formatarMinutos(resumo.minutosTotal - resumo.minutosFeitos) : '0h', texto: 'para terminar' },
              { valor: String(questoesHoje?.questoes ?? 0), texto: 'questões feitas hoje' },
              { valor: questoesHoje ? `${questoesHoje.porcentagem}%` : '–', texto: 'de acertos hoje' },
            ]}
          />
          <ol aria-label="Atividades de hoje" className="mt-6 space-y-3">
            {lista.map((meta, i) => (
              <Atividade key={meta.id} meta={meta} numero={i + 1} hoje={hoje} atual={meta.id === faltam[0]?.id} onEditar={() => setEditando(meta)} />
            ))}
          </ol>
        </>
      )}

      {faltam.length === 0 && nadaPlanejado && (
        <Card className="mt-6 border-transparent bg-muted p-6">
          <p className="max-w-prose">Não há mais nada no plano. Monte a semana ou crie um ciclo com suas matérias.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => setActiveView('ciclos')}>Criar um ciclo</Button>
            <Button variant="outline" onClick={() => setActiveView('planejamento')}>Montar a semana</Button>
          </div>
        </Card>
      )}

      <div className="mt-5 flex flex-wrap gap-x-6 pr-16">
        <button type="button" className="link min-h-11" onClick={() => setModal('horas')}>Mudar horas</button>
        <button type="button" className="link min-h-11" onClick={() => setModal('pausar')}>Pausar plano</button>
        {revisoesFora > 0 && (
          <button type="button" className="link min-h-11 text-left" onClick={() => setActiveView('revisoes')}>
            {revisoesFora === 1 ? '1 revisão avulsa para fazer' : `${revisoesFora} revisões avulsas para fazer`}
          </button>
        )}
      </div>

      <Modal isOpen={modal === 'horas'} onClose={fechar} size="md">{modal === 'horas' && <HorasModal onClose={fechar} />}</Modal>
      <Modal isOpen={modal === 'pausar'} onClose={fechar} size="sm">{modal === 'pausar' && <PausarModal onClose={fechar} />}</Modal>
      <Modal isOpen={modal === 'adiantar' && !!proximo} onClose={fechar} size="md">
        {modal === 'adiantar' && proximo && <AdiantarModal proximo={proximo} onClose={fechar} />}
      </Modal>
      <Modal isOpen={!!editando} onClose={() => setEditando(null)} size="md">
        {editando && <AtividadeModal key={editando.id} item={itemDaMeta(editando)} onClose={() => setEditando(null)} />}
      </Modal>
    </div>
  );
};

export default Atividades;
