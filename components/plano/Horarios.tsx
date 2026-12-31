import React, { useMemo, useState } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useEditalStore } from '../../stores/useEditalStore';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useNavigation } from '../../hooks/useNavigation';
import { useMentoriaStore } from '../../stores/useMentoriaStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { cn } from '../../lib/utils';
import { addDaysISO } from '../../utils/dateUtils';
import { DIAS, diasEntre, minutosPadrao, type MinutosPorDia } from '../../utils/metasDiarias';
import { formatarMinutos, opcoesTempoDia } from '../../utils/planoCargo';
import { preverTermino, simularTermino, somarSemana } from '../../utils/previsao';
import { TopoDaTela, plural } from '../estudar/pecas';
import { Barra } from '../estudar/graficos';
import DataDaProva from '../DataDaProva';
import { ChevronDownIcon } from '../icons';
import { RestaurarModal } from '../Mentoria';
import { DIA_LABEL, PausarModal } from '../ModaisPlano';
import { toast } from '../Sonner';
import { Card } from '../shadcn/card';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { porExtenso } from './datas';
import ModalSimples from './ModalSimples';
import { DiasModal, emTexto, LimiteModal, RecomecarModal, ReorganizarModal } from './regras';

const PADRAO = 120;
const PASSO = 30;
const MAXIMO = 720;
const mais = (minutos: number) => Math.min(MAXIMO, (Math.floor(minutos / PASSO) + 1) * PASSO);
const menos = (minutos: number) => Math.max(0, (Math.ceil(minutos / PASSO) - 1) * PASSO);
const dataLonga = (iso: string, hoje: string) => porExtenso(iso, diasEntre(hoje, iso) > 300 ? "d 'de' MMMM 'de' yyyy" : "d 'de' MMMM");
const PASSO_BOTAO = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground text-xl font-semibold leading-none hover:bg-muted disabled:opacity-30';

const IguaisModal: React.FC<{ minutos: MinutosPorDia; onUsar: (minutos: MinutosPorDia) => void; onClose: () => void }> = ({ minutos, onUsar, onClose }) => {
  const deEstudo = DIAS.filter(d => minutos[d] > 0);
  const [dias, setDias] = useState(deEstudo.length ? deEstudo : DIAS.slice(0, 5));
  const [tempo, setTempo] = useState(minutos[deEstudo[0]] || 120);
  return (
    <ModalSimples titulo="Dias iguais" onClose={onClose} enviar="Usar nestes dias" desativado={dias.length === 0}
      onEnviar={() => { onUsar(Object.fromEntries(DIAS.map(d => [d, dias.includes(d) ? tempo : minutos[d]])) as MinutosPorDia); onClose(); }}>
      <Select id="iguais-tempo" label="Tempo em cada dia" value={String(tempo)} onChange={e => setTempo(Number(e.target.value))} options={opcoesTempoDia(tempo)} />
      <fieldset>
        <legend className="mb-2 text-base font-medium">Dias</legend>
        <div className="flex flex-wrap gap-2">
          {DIAS.map(d => (
            <button key={d} type="button" aria-pressed={dias.includes(d)} onClick={() => setDias(dias.includes(d) ? dias.filter(x => x !== d) : [...dias, d])}
              className={`min-h-11 rounded-full border-2 px-4 text-base font-semibold ${dias.includes(d) ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground'}`}>
              {DIA_LABEL[d]}
            </button>
          ))}
        </div>
      </fieldset>
    </ModalSimples>
  );
};

/** A volta do ciclo em uma linha só. A ordem se muda em uma tela própria. */
const Ordem: React.FC = () => {
  const { navigateTo } = useNavigation();
  const ciclo = useMetasStore(state => state.ciclo);
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const etapas = ciclo?.etapas ?? [];
  const proxima = etapas.length ? (ciclo?.posicao ?? 0) % etapas.length : -1;
  return (
    <section aria-labelledby="ordem-materias" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ordem-materias" className="text-[26px] font-bold tracking-[-0.01em]">Ordem das matérias</h2>
        <Button variant="outline" onClick={() => navigateTo('ciclos')}>{etapas.length ? 'Mudar ordem' : 'Montar a ordem'}</Button>
      </div>
      {etapas.length === 0 ? <p className="mt-2 max-w-prose text-muted-foreground">Sem uma ordem, só entram no dia as atividades que você ou o mentor marcaram.</p> : (
        <>
          <ol className="mt-4 flex flex-wrap gap-2">
            {etapas.map((e, i) => (
              <li key={i} aria-current={i === proxima ? 'step' : undefined} className={cn('rounded-full px-4 py-2', i === proxima ? 'bg-primary font-semibold text-primary-foreground' : 'bg-muted')}>
                {disciplinas.find(d => d.id === e.disciplinaId)?.nome ?? 'Matéria excluída'} <span className="opacity-80">{formatarMinutos(e.minutos)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-muted-foreground">A matéria em azul é a próxima. Depois da última, começa de novo.</p>
        </>
      )}
    </section>
  );
};

type Janela = 'questoes' | 'revisoes' | 'limite' | 'pausar' | 'reorganizar' | 'mentor' | 'recomecar';

const Regras: React.FC = () => {
  const { motorAtivo, reposicao, limiteTeoria, minutosPorDia, pausas, hoje, metas, studyPlanId } = useMetasStore();
  const temMentor = useMentoriaStore(state => !!state.mentoria && state.planoId === studyPlanId);
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => setJanela(null);
  const pausa = pausas.find(p => !p.fim || p.fim > hoje);
  const atrasadas = metas.filter(m => m.status === 'pendente' && m.data_original < hoje).length;
  const depois = (dias: number[], tipo: 'questao' | 'revisao') => `${emTexto(dias)} ${dias.at(-1) === 1 ? 'dia' : 'dias'} depois da teoria, ${formatarMinutos(minutosPadrao(tipo))} cada.`;

  const linhas: { id: Janela; titulo: string; texto: string; botao: string }[] = [
    ...(atrasadas ? [{ id: 'reorganizar' as const, titulo: 'Atrasos', texto: `${plural(atrasadas, 'atividade atrasada', 'atividades atrasadas')}.`, botao: 'Zerar atrasos' }] : []),
    { id: 'pausar', titulo: 'Pausa', texto: pausa ? (pausa.inicio > hoje ? `Marcada para ${porExtenso(pausa.inicio)}.` : `Pausado desde ${porExtenso(pausa.inicio)}.`) : 'Férias ou viagem: nada cai nesses dias.', botao: pausa ? 'Ver pausa' : 'Pausar' },
    ...(motorAtivo ? [
      { id: 'questoes' as const, titulo: 'Questões', texto: depois(reposicao.questoes, 'questao'), botao: 'Mudar dias' },
      { id: 'revisoes' as const, titulo: 'Revisões', texto: depois(reposicao.revisoes, 'revisao'), botao: 'Mudar dias' },
    ] : []),
    ...(minutosPorDia ? [{ id: 'limite' as const, titulo: 'Teoria', texto: limiteTeoria ? `No máximo ${plural(limiteTeoria, 'matéria', 'matérias')} por dia.` : 'Sem limite de matérias por dia.', botao: 'Mudar limite' }] : []),
    ...(temMentor ? [{ id: 'mentor' as const, titulo: 'Plano do mentor', texto: 'Desfaz as mudanças que você fez.', botao: 'Ver mudanças' }] : []),
    { id: 'recomecar', titulo: 'Recomeçar', texto: 'Volta ao primeiro assunto. O histórico fica.', botao: 'Recomeçar' },
  ];
  return (
    <section aria-labelledby="regras-plano" className="mt-10">
      <h2 id="regras-plano" className="text-[26px] font-bold tracking-[-0.01em]">Regras do plano</h2>
      <ul className="mt-3 border-t-2 border-foreground">
        {linhas.map(l => (
          <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 border-b border-border py-2 sm:grid-cols-[170px_minmax(0,1fr)_auto]">
            <b className="font-semibold">{l.titulo}</b>
            <span className="col-start-1 text-muted-foreground sm:col-start-auto">{l.texto}</span>
            <button type="button" className="link col-start-2 row-span-2 row-start-1 min-h-11 text-right sm:col-start-auto sm:row-span-1 sm:row-start-auto" aria-label={`${l.botao}: ${l.titulo}`} onClick={() => setJanela(l.id)}>{l.botao}</button>
          </li>
        ))}
      </ul>
      <Modal isOpen={!!janela} onClose={fechar} size={janela === 'mentor' || janela === 'reorganizar' || janela === 'pausar' ? 'md' : 'sm'}>
        {(janela === 'questoes' || janela === 'revisoes') && <DiasModal tipo={janela} onClose={fechar} />}
        {janela === 'limite' && <LimiteModal onClose={fechar} />}
        {janela === 'pausar' && <PausarModal onClose={fechar} />}
        {janela === 'reorganizar' && <ReorganizarModal onClose={fechar} />}
        {janela === 'mentor' && <RestaurarModal onClose={fechar} />}
        {janela === 'recomecar' && <RecomecarModal onClose={fechar} />}
      </Modal>
    </section>
  );
};

/** Quanto tempo a pessoa tem em cada dia, a ordem das matérias e as regras que montam a fila. */
const Horarios: React.FC = () => {
  const { minutosPorDia, limiteTeoria, salvarRotina, ocupado, metas, pausas, hoje } = useMetasStore();
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const sessoes = useEstudosStore(state => state.sessoes);
  const prova = useEditalStore(state => (state.editalAtivo?.data_alvo ?? '').split('T')[0]);
  const guardados = minutosPorDia ?? (Object.fromEntries(DIAS.map(d => [d, PADRAO])) as MinutosPorDia);
  const [editados, setEditados] = useState<MinutosPorDia | null>(null);
  const [iguais, setIguais] = useState(false);
  const [alvo, setAlvo] = useState(() => (prova > addDaysISO(hoje, 14) ? addDaysISO(prova, -14) : addDaysISO(hoje, 90)));
  const minutos = editados ?? guardados;
  const mudou = !minutosPorDia || DIAS.some(d => minutos[d] !== (minutosPorDia[d] || 0));
  const maior = Math.max(...DIAS.map(d => minutos[d]), 1);

  const entrada = useMemo(() => ({ disciplinas, sessoes, metas, minutosPorDia: minutos, prova: prova || null, hoje, pausas }), [disciplinas, sessoes, metas, minutos, prova, hoje, pausas]);
  const previsao = useMemo(() => preverTermino(entrada), [entrada]);
  const simulacao = useMemo(() => (alvo > hoje ? simularTermino({ ...entrada, prova: null }, alvo) : null), [entrada, alvo, hoje]);
  const termino = previsao?.terminoPeloPlano ?? null;
  const folga = termino && prova > hoje ? diasEntre(termino, prova) : null;
  const semana = somarSemana(minutos);

  const salvar = async () => {
    if (!(await salvarRotina(minutos, limiteTeoria))) return;
    setEditados(null);
    toast.success('Horas salvas.');
  };
  const linhas: [string, React.ReactNode][] = [
    ['Por semana', formatarMinutos(semana)],
    ...(previsao && previsao.faltam > 0 ? [['Término previsto', termino ? dataLonga(termino, hoje) : 'mais de 5 anos'] as [string, string]] : []),
    ...(folga !== null && previsao?.faltam ? [['Folga até a prova', folga > 0 ? plural(folga, 'dia', 'dias') : <span key="f" className="text-destructive">{folga === 0 ? 'nenhuma' : `passa ${plural(-folga, 'dia', 'dias')}`}</span>] as [string, React.ReactNode]] : []),
  ];

  return (
    <>
      <TopoDaTela titulo="Rotina" texto="Quanto tempo você tem em cada dia. O plano se ajusta sozinho.">
        <Button variant="outline" onClick={() => setIguais(true)}>Dias iguais</Button>
        <Button onClick={salvar} loading={ocupado} disabled={!mudou}>Salvar horas</Button>
      </TopoDaTela>
      <div className="mt-7 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <ul aria-label="Tempo por dia" className="border-t-2 border-foreground">
          {DIAS.map(d => (
            <li key={d} className="flex flex-wrap items-center gap-x-4 border-b border-border py-2.5 sm:flex-nowrap">
              <span className="w-24 shrink-0 font-semibold">{DIA_LABEL[d]}</span>
              <span className="ml-auto flex shrink-0 items-center gap-1 sm:ml-0">
                <button type="button" className={PASSO_BOTAO} aria-label={`Menos tempo: ${DIA_LABEL[d]}`} disabled={minutos[d] === 0} onClick={() => setEditados({ ...minutos, [d]: menos(minutos[d]) })}>−</button>
                <output aria-label={`Tempo: ${DIA_LABEL[d]}`} className="w-[74px] text-center font-bold tabular-nums">{minutos[d] ? formatarMinutos(minutos[d]) : 'folga'}</output>
                <button type="button" className={PASSO_BOTAO} aria-label={`Mais tempo: ${DIA_LABEL[d]}`} disabled={minutos[d] >= MAXIMO} onClick={() => setEditados({ ...minutos, [d]: mais(minutos[d]) })}>+</button>
              </span>
              <Barra valor={(minutos[d] / maior) * 100} className="mt-2 w-full basis-full sm:mt-0 sm:basis-auto" />
            </li>
          ))}
        </ul>
        <div className="space-y-4">
          <Card as="section" aria-label="Com estas horas" className="border-transparent bg-muted px-6 py-5">
            <h2 className="text-[19px] font-bold">Com estas horas</h2>
            <dl className="mt-2">
              {linhas.map(([nome, valor]) => (
                <div key={nome} className="flex justify-between gap-4 border-b border-border py-2.5 last:border-0">
                  <dt>{nome}</dt><dd className="text-right font-bold">{valor}</dd>
                </div>
              ))}
            </dl>
            <DataDaProva hoje={hoje} />
            {previsao?.ritmoReal && previsao.atrasado && (
              <p className="mt-1 text-destructive">
                Nas últimas semanas você estudou {formatarMinutos(Math.round(previsao.ritmoSemanal))} por semana. {previsao.termino ? `Nesse ritmo, termina em ${dataLonga(previsao.termino, hoje)}.` : 'Nesse ritmo, não dá tempo.'}
              </p>
            )}
            <details className="group mt-2 border-t border-border">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
                Quero terminar antes<ChevronDownIcon className="h-5 w-5 transition-transform group-open:rotate-180" />
              </summary>
              <Input id="horarios-alvo" label="Terminar até" type="date" min={addDaysISO(hoje, 1)} value={alvo} onChange={e => setAlvo(e.target.value)} />
              <div aria-live="polite" className="mt-3">
                {!simulacao ? (
                  <p>{alvo <= hoje ? 'Escolha um dia depois de hoje.' : 'Coloque suas horas e os assuntos do edital para simular.'}</p>
                ) : simulacao.jaBasta ? (
                  <p>Estas horas já bastam.</p>
                ) : simulacao.impossivel ? (
                  <p>Não dá, nem com 12h por dia. O mais cedo seria {dataLonga(simulacao.termino, hoje)}.</p>
                ) : (
                  <>
                    <p>Você precisa de <b>{formatarMinutos(somarSemana(simulacao.minutosPorDia))} por semana</b>{simulacao.usaFolgas ? ', usando os dias de folga' : ''}. Hoje são {formatarMinutos(semana)}.</p>
                    <Button variant="outline" className="mt-4" onClick={() => setEditados(simulacao.minutosPorDia)}>Usar estas horas</Button>
                  </>
                )}
              </div>
            </details>
          </Card>
          {editados && mudou && <p role="status" className="font-semibold">Falta salvar as mudanças.</p>}
        </div>
      </div>
      <Ordem />
      <Regras />
      <Modal isOpen={iguais} onClose={() => setIguais(false)} size="sm">{iguais && <IguaisModal minutos={minutos} onUsar={setEditados} onClose={() => setIguais(false)} />}</Modal>
    </>
  );
};

export default Horarios;
