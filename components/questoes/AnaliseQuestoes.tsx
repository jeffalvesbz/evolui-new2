import React, { useMemo, useState } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useEditalStore } from '../../stores/useEditalStore';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useSubscriptionStore } from '../../stores/useSubscriptionStore';
import { getSaoPauloDateISO } from '../../utils/dateUtils';
import { analisarQuestoes, MINIMO_POR_ASSUNTO } from '../../utils/desempenho';
import { minutosPadrao } from '../../utils/metasDiarias';
import { calcularAcertosPorMes } from '../../utils/progressoEtapas';
import { Barra, LinhaDeAcertos } from '../estudar/graficos';
import { ACERTO_BAIXO, Escolha, Numeros, SemPlano, TD, TH, TopoDaTela } from '../estudar/pecas';
import { opcoesDeDia, porExtenso } from '../plano/datas';
import PremiumFeatureWrapper from '../PremiumFeatureWrapper';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../shadcn/card';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

const PERIODOS = [['30', '30 dias'], ['180', '6 meses'], ['tudo', 'Tudo']] as const;
const ORDENS = [['erros', 'Mais erros'], ['questoes', 'Mais questões']] as const;
const ANTES = { 30: '30 dias antes', 180: '6 meses antes', tudo: '' };

/** Acertos mês a mês, no geral ou em uma matéria. */
const AcertosPorMes: React.FC<{ hoje: string }> = ({ hoje }) => {
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const sessoes = useEstudosStore(state => state.sessoes);
  const [materiaId, setMateriaId] = useState('');
  const opcoes = useMemo(() => {
    const comQuestoes = new Set(sessoes.filter(s => (s.questoes_certas ?? 0) + (s.questoes_erradas ?? 0) > 0).map(s => s.topico_id));
    return disciplinas.filter(d => d.topicos?.some(t => comQuestoes.has(t.id)));
  }, [disciplinas, sessoes]);
  const escolhida = opcoes.find(d => d.id === materiaId);
  const pontos = useMemo(() => {
    const meses = calcularAcertosPorMes(sessoes, hoje, escolhida && new Set(escolhida.topicos.map(t => t.id)));
    // Quem começou agora não precisa ver um ano vazio
    const primeiro = meses.findIndex(m => m.acertos !== null);
    return meses.slice(primeiro < 0 ? 0 : Math.min(primeiro, 6)).map(m => ({
      chave: m.mes,
      rotulo: porExtenso(`${m.mes}-01`, 'MMM'),
      nome: porExtenso(`${m.mes}-01`, "MMMM 'de' yyyy"),
      valor: m.acertos,
      detalhe: `${m.certas} de ${m.questoes} questões`,
    }));
  }, [sessoes, hoje, escolhida]);

  return (
    <Card className="border-transparent bg-muted">
      <CardHeader className="sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div><CardTitle>Acertos por mês</CardTitle><CardDescription>Nos últimos 12 meses</CardDescription></div>
        <Select aria-label="Matéria do gráfico" containerClassName="mt-2 sm:mt-0 sm:w-56" value={escolhida?.id ?? ''} onChange={e => setMateriaId(e.target.value)} options={[{ value: '', label: 'Todas as matérias' }, ...opcoes.map(d => ({ value: d.id, label: d.nome }))]} />
      </CardHeader>
      <CardContent>
        {pontos.some(p => p.valor !== null)
          ? <LinhaDeAcertos pontos={pontos} />
          : <p className="text-muted-foreground">Nenhuma questão nos últimos 12 meses.</p>}
      </CardContent>
    </Card>
  );
};

type Assunto = ReturnType<typeof analisarQuestoes>['assuntos'][number];

/** Assuntos fracos, com um toque para virar atividade, ou os mais fortes. */
const Assuntos: React.FC<{ assuntos: Assunto[] }> = ({ assuntos }) => {
  const { metas, hoje, pausas, ocupado, studyPlanId, erro, acrescentar } = useMetasStore();
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const [ver, setVer] = useState<'erros' | 'acertos'>('erros');
  const [quantos, setQuantos] = useState(5);
  const lista = ver === 'erros' ? assuntos.filter(a => a.porcentagem < 90) : [...assuntos].reverse();
  const noPlano = useMemo(() => new Set(metas.filter(m => m.status === 'pendente' && m.modalidade === 'questao').map(m => m.topico_id)), [metas]);
  const podePor = studyPlanId === editalId && !erro;

  return (
    <Card className="border-transparent bg-muted">
      <CardHeader>
        <CardTitle>{ver === 'erros' ? 'Assuntos com mais erros' : 'Assuntos com mais acertos'}</CardTitle>
        <CardDescription>Com pelo menos {MINIMO_POR_ASSUNTO} questões no período</CardDescription>
        <Escolha rotulo="Assuntos" className="mt-3" opcoes={[['erros', 'Mais erros'], ['acertos', 'Mais acertos']]} valor={ver} onChange={valor => { setVer(valor); setQuantos(5); }} />
      </CardHeader>
      <CardContent>
        {lista.length === 0 ? (
          <p className="text-muted-foreground">{assuntos.length ? 'Nenhum assunto fraco no período.' : 'Ainda não há questões suficientes em um mesmo assunto.'}</p>
        ) : (
          <>
            <ul>
              {lista.slice(0, quantos).map(a => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-foreground/10 py-2.5 first:pt-0">
                  <span className="min-w-0 flex-1 basis-36">
                    <b className="block break-words font-semibold leading-snug">{a.titulo}</b>
                    <span className="block text-base text-muted-foreground">{a.materia}, {a.questoes} questões</span>
                  </span>
                  {ver === 'erros' && podePor && (noPlano.has(a.id)
                    ? <span className="order-last text-base text-muted-foreground sm:order-none">No plano</span>
                    : <Button size="sm" variant="outline" className="order-last sm:order-none" disabled={ocupado} aria-label={`Pôr ${a.titulo} no plano`} onClick={() => acrescentar({ topicoId: a.id, modalidade: 'questao', minutos: minutosPadrao('questao'), data: opcoesDeDia(hoje, pausas)[0]?.value ?? hoje })}>Pôr no plano</Button>)}
                  <b className={`w-12 shrink-0 text-right ${a.porcentagem < ACERTO_BAIXO ? 'text-destructive' : ''}`}>{a.porcentagem}%</b>
                </li>
              ))}
            </ul>
            {lista.length > quantos && <button type="button" className="link mt-2 min-h-11" onClick={() => setQuantos(lista.length)}>Ver todos os {lista.length}</button>}
          </>
        )}
      </CardContent>
    </Card>
  );
};

const diferencaEmTexto = (d: number | null) =>
  d === null ? '–' : d === 0 ? 'igual' : `${d > 0 ? 'mais' : 'menos'} ${Math.abs(d)} ${Math.abs(d) === 1 ? 'ponto' : 'pontos'}`;

const AnaliseQuestoes: React.FC<{ setActiveView: (view: string) => void }> = ({ setActiveView }) => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const bloqueado = useSubscriptionStore(state => state.planType === 'free');
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const sessoes = useEstudosStore(state => state.sessoes);
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number][0]>('30');
  const [ordem, setOrdem] = useState<(typeof ORDENS)[number][0]>('erros');
  const hoje = getSaoPauloDateISO();
  const { geral, materias, assuntos } = useMemo(
    () => analisarQuestoes(disciplinas, sessoes, hoje, periodo === 'tudo' ? null : Number(periodo)),
    [disciplinas, sessoes, hoje, periodo]
  );
  const temAlguma = useMemo(() => sessoes.some(s => (s.questoes_certas ?? 0) + (s.questoes_erradas ?? 0) > 0), [sessoes]);
  const lista = [...materias].sort((a, b) => (ordem === 'erros' ? a.porcentagem - b.porcentagem : b.questoes - a.questoes) || a.materia.localeCompare(b.materia));

  if (!editalId) return <SemPlano titulo="Análise de questões" />;
  if (!temAlguma) return (
    <TopoDaTela titulo="Análise de questões" texto="Lance suas questões para ver onde acerta e onde erra.">
      <Button onClick={() => setActiveView('lancar')}>Lançar questões</Button>
    </TopoDaTela>
  );

  return (
    <div className="text-[17px]">
      <TopoDaTela titulo="Análise de questões" texto="Questões das atividades e dos lançamentos, sem os simulados.">
        <Escolha rotulo="Período" opcoes={PERIODOS} valor={periodo} onChange={setPeriodo} />
      </TopoDaTela>
      <Numeros
        className="mt-7"
        itens={[
          { valor: (geral?.questoes ?? 0).toLocaleString('pt-BR'), texto: 'questões feitas' },
          { valor: geral ? `${geral.porcentagem}%` : '–', texto: 'de acertos' },
          { valor: (geral ? geral.questoes - geral.certas : 0).toLocaleString('pt-BR'), texto: 'erros' },
          { valor: (geral ? 2 * geral.certas - geral.questoes : 0).toLocaleString('pt-BR'), texto: 'certas menos erradas' },
        ]}
      />
      <PremiumFeatureWrapper isLocked={bloqueado} requiredPlan="pro" feature="Descubra os assuntos em que você mais erra">
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <AcertosPorMes hoje={hoje} />
          <Assuntos key={periodo} assuntos={assuntos} />
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[22px] font-bold">Por matéria</h2>
          <Escolha rotulo="Ordem das matérias" opcoes={ORDENS} valor={ordem} onChange={setOrdem} />
        </div>
        {lista.length === 0 ? <p className="mt-4 border-t-2 border-foreground py-5 text-muted-foreground">Nenhuma questão nesse período.</p> : (
          <table className="mt-3 w-full">
            <thead>
              <tr>
                <th className={TH}>Matéria</th>
                <th className={`${TH} hidden pl-4 text-right sm:table-cell`}>Questões</th>
                <th className={`${TH} hidden pl-4 text-right md:table-cell`}>Certas</th>
                <th className={`${TH} hidden pl-4 text-right md:table-cell`}>Erradas</th>
                <th className={`${TH} w-[38%] pl-4 md:w-[26%]`}>Acertos</th>
                {periodo !== 'tudo' && <th className={`${TH} hidden whitespace-nowrap pl-4 text-right lg:table-cell`}>Contra {ANTES[periodo]}</th>}
              </tr>
            </thead>
            <tbody>
              {lista.map(m => (
                <tr key={m.materia}>
                  <td className={`${TD} break-words`}>
                    <b className="font-semibold leading-snug">{m.materia}</b>
                    <span className="block text-base text-muted-foreground sm:hidden">{m.certas} de {m.questoes}</span>
                    {m.diferenca !== null && <span className={`block text-base lg:hidden ${m.diferenca < 0 ? 'text-destructive' : 'text-questoes'}`}>{diferencaEmTexto(m.diferenca)}</span>}
                  </td>
                  <td className={`${TD} hidden pl-4 text-right sm:table-cell`}>{m.questoes}</td>
                  <td className={`${TD} hidden pl-4 text-right md:table-cell`}>{m.certas}</td>
                  <td className={`${TD} hidden pl-4 text-right md:table-cell`}>{m.questoes - m.certas}</td>
                  <td className={`${TD} pl-4`}>
                    <span className="flex items-center gap-3">
                      <Barra valor={m.porcentagem} cor="bg-grafico-questoes" className="flex-1" />
                      <b className={`w-12 text-right ${m.porcentagem < ACERTO_BAIXO ? 'text-destructive' : ''}`}>{m.porcentagem}%</b>
                    </span>
                  </td>
                  {periodo !== 'tudo' && (
                    <td className={`${TD} hidden whitespace-nowrap pl-4 text-right lg:table-cell ${!m.diferenca ? 'text-muted-foreground' : m.diferenca < 0 ? 'font-semibold text-destructive' : 'font-semibold text-questoes'}`}>{diferencaEmTexto(m.diferenca)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PremiumFeatureWrapper>
    </div>
  );
};

export default AnaliseQuestoes;
