import React, { useMemo, useState } from 'react';
import { useDailyGoalStore } from '../../stores/useDailyGoalStore';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useEditalStore } from '../../stores/useEditalStore';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { addDaysISO } from '../../utils/dateUtils';
import { DIAS, diasEntre, type MinutosPorDia } from '../../utils/metasDiarias';
import { formatarMinutos, opcoesTempoDia } from '../../utils/planoCargo';
import { preverTermino, simularTermino, somarSemana } from '../../utils/previsao';
import { TopoDaTela, plural } from '../estudar/pecas';
import { Barra } from '../estudar/graficos';
import { DIA_LABEL } from '../ModaisPlano';
import { toast } from '../Sonner';
import { Card } from '../shadcn/card';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { porExtenso } from './datas';
import ModalSimples from './ModalSimples';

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

/** Quanto tempo a pessoa tem em cada dia e o que isso faz com o término. */
const Horarios: React.FC = () => {
  const { minutosPorDia, limiteTeoria, salvarRotina, ocupado, metas, pausas, hoje } = useMetasStore();
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const sessoes = useEstudosStore(state => state.sessoes);
  const prova = useEditalStore(state => (state.editalAtivo?.data_alvo ?? '').split('T')[0]);
  const padrao = useDailyGoalStore(state => state.goalMinutes);
  const guardados = minutosPorDia ?? (Object.fromEntries(DIAS.map(d => [d, padrao])) as MinutosPorDia);
  const [editados, setEditados] = useState<MinutosPorDia | null>(null);
  const [iguais, setIguais] = useState(false);
  const [alvo, setAlvo] = useState(() => (prova > addDaysISO(hoje, 14) ? addDaysISO(prova, -14) : addDaysISO(hoje, 90)));
  const minutos = editados ?? guardados;
  const mudou = !minutosPorDia || DIAS.some(d => minutos[d] !== (minutosPorDia[d] || 0));
  const maior = Math.max(...DIAS.map(d => minutos[d]), 1);

  const entrada = useMemo(() => ({ disciplinas, sessoes, metas, minutosPorDia: minutos, prova: null, hoje, pausas }), [disciplinas, sessoes, metas, minutos, hoje, pausas]);
  const previsao = useMemo(() => preverTermino(entrada), [entrada]);
  const simulacao = useMemo(() => (alvo > hoje ? simularTermino(entrada, alvo) : null), [entrada, alvo, hoje]);
  const termino = previsao?.terminoPeloPlano ?? null;
  const folga = termino && prova > hoje ? diasEntre(termino, prova) : null;
  const semana = somarSemana(minutos);

  const salvar = async () => {
    if (!(await salvarRotina(minutos, limiteTeoria))) return;
    setEditados(null);
    toast.success('Horários salvos.');
  };
  const linhas: [string, React.ReactNode][] = [
    ['Por semana', formatarMinutos(semana)],
    ...(previsao && previsao.faltam > 0 ? [['Término previsto', termino ? dataLonga(termino, hoje) : 'mais de 5 anos'] as [string, string]] : []),
    ['Prova', prova ? dataLonga(prova, hoje) : 'sem data'],
    ...(folga !== null && previsao?.faltam ? [['Folga até a prova', folga > 0 ? plural(folga, 'dia', 'dias') : <span key="f" className="text-destructive">{folga === 0 ? 'nenhuma' : `passa ${plural(-folga, 'dia', 'dias')}`}</span>] as [string, React.ReactNode]] : []),
  ];

  return (
    <>
      <TopoDaTela titulo="Horários" texto="Quanto tempo você tem em cada dia. O plano se ajusta sozinho.">
        <Button variant="outline" onClick={() => setIguais(true)}>Dias iguais</Button>
        <Button onClick={salvar} loading={ocupado} disabled={!mudou}>Salvar</Button>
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
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
          <Card as="section" aria-label="Com estas horas" className="border-transparent bg-muted px-6 py-5">
            <h2 className="text-[19px] font-bold">Com estas horas</h2>
            <dl className="mt-2">
              {linhas.map(([nome, valor]) => (
                <div key={nome} className="flex justify-between gap-4 border-b border-border py-2.5 last:border-0">
                  <dt>{nome}</dt><dd className="text-right font-bold">{valor}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card as="section" aria-label="Quero terminar antes" className="border-transparent bg-muted px-6 py-5">
            <h2 className="mb-3 text-[19px] font-bold">Quero terminar antes</h2>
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
          </Card>
          {editados && mudou && <p role="status" className="font-semibold md:col-span-2 xl:col-span-1">Falta salvar as mudanças.</p>}
        </div>
      </div>
      <Modal isOpen={iguais} onClose={() => setIguais(false)} size="sm">{iguais && <IguaisModal minutos={minutos} onUsar={setEditados} onClose={() => setIguais(false)} />}</Modal>
    </>
  );
};

export default Horarios;
