import React, { useEffect, useMemo, useState } from 'react';
import { getMetasEtapas } from '../services/metasService';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { resumirPlano, type MateriaDoPlano } from '../utils/desempenho';
import { porcentagem, type Contagem, type EtapasAssunto, type MetaEtapa } from '../utils/progressoEtapas';
import { Barra } from './estudar/graficos';
import { ACERTO_BAIXO, Escolha, horas, NumerosDoPainel, plural, SemPlano, TopoDaTela } from './estudar/pecas';
import { usePrevisao } from './estudar/usePrevisao';
import { ChevronDownIcon } from './icons';
import PremiumFeatureWrapper from './PremiumFeatureWrapper';
import { Card } from './shadcn/card';
import { Button } from './ui/Button';

const ORDENS = [['atrasadas', 'Mais atrasadas'], ['erros', 'Mais erros'], ['tempo', 'Mais tempo']] as const;
type Ordem = (typeof ORDENS)[number][0];

const feito = ({ feitos, total }: Contagem) => porcentagem(feitos, total);
const COMPARAR: Record<Ordem, (a: MateriaDoPlano, b: MateriaDoPlano) => number> = {
  atrasadas: (a, b) => feito(a.teoria) - feito(b.teoria),
  // Sem questões ainda não dá para saber: vai para o fim
  erros: (a, b) => (a.acertos ?? 101) - (b.acertos ?? 101),
  tempo: (a, b) => b.minutos - a.minutos,
};

const Etapa: React.FC<{ nome: string; cor: string; contagem: Contagem; texto: string }> = ({ nome, cor, contagem, texto }) => (
  <Card as="div" className="p-5">
    <h2 className="font-semibold">{nome}</h2>
    <p className="text-[34px] font-extrabold leading-tight tracking-[-0.02em]">{contagem.total ? `${feito(contagem)}%` : '–'}</p>
    <Barra valor={feito(contagem)} cor={cor} className="mt-2" />
    <p className="mt-2 text-base text-muted-foreground">{texto}</p>
  </Card>
);

const TEORIA: Record<EtapasAssunto['teoria'], string> = { concluida: 'Estudado', andamento: 'Em andamento', nao_iniciada: 'Por estudar' };

const LinhaAssunto: React.FC<{ assunto: EtapasAssunto }> = ({ assunto: a }) => {
  const questoes = [
    a.questoes > 0 && `${plural(a.questoes, 'questão', 'questões')}, ${porcentagem(a.certas, a.questoes)}% de acertos`,
    a.metasQuestoes.total > 0 && `${a.metasQuestoes.feitos} de ${plural(a.metasQuestoes.total, 'atividade', 'atividades')} de questões`,
  ].filter(Boolean).join('; ') || 'Sem questões';
  const cor = (tem: boolean) => (tem ? '' : 'text-muted-foreground');
  return (
    <li className="grid gap-x-6 gap-y-0.5 py-3 text-base md:grid-cols-[minmax(0,1fr)_8rem_15rem_8rem]">
      <span className="break-words font-semibold">{a.titulo}</span>
      <span className={a.teoria === 'concluida' ? 'font-semibold text-teoria' : cor(a.teoria === 'andamento')}>{TEORIA[a.teoria]}</span>
      <span className={cor(a.questoes > 0 || a.metasQuestoes.feitos > 0)}>{questoes}</span>
      <span className={cor(a.revisoes.feitos > 0)}>{a.revisoes.total ? `${a.revisoes.feitos} de ${plural(a.revisoes.total, 'revisão', 'revisões')}` : 'Sem revisões'}</span>
    </li>
  );
};

const GRADE = 'lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1.8fr)_5rem_5rem_5rem_4rem_1.5rem]';

const LinhaMateria: React.FC<{ materia: MateriaDoPlano }> = ({ materia: m }) => (
  <details className="group border-b border-border">
    <summary className={`grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3.5 transition-colors hover:bg-muted [&::-webkit-details-marker]:hidden ${GRADE}`}>
      <b className="min-w-0 break-words font-semibold leading-snug">{m.nome}</b>
      <ChevronDownIcon className="h-5 w-5 justify-self-end text-muted-foreground transition-transform group-open:rotate-180 lg:order-last" />
      <span className="col-span-2 flex items-center gap-3 lg:col-span-1">
        <Barra valor={feito(m.teoria)} className="flex-1" />
        <span className="w-16 shrink-0 text-base text-muted-foreground">{m.teoria.feitos} de {m.teoria.total}</span>
      </span>
      <span className="col-span-2 flex flex-wrap gap-x-4 text-base text-muted-foreground lg:contents lg:text-foreground">
        <span className="lg:text-right">{m.questoesFeitas.toLocaleString('pt-BR')}<span className="lg:sr-only"> {m.questoesFeitas === 1 ? 'questão' : 'questões'}</span></span>
        <span className={`lg:text-right lg:font-bold ${m.acertos !== null && m.acertos < ACERTO_BAIXO ? 'text-destructive' : ''}`}>{m.acertos === null ? <span className="hidden lg:inline">–</span> : <>{m.acertos}%<span className="lg:sr-only"> de acertos</span></>}</span>
        <span className="lg:text-right">{m.revisoes.total ? `${m.revisoes.feitos} de ${m.revisoes.total}` : '0'}<span className="lg:sr-only"> revisões</span></span>
        <span className="lg:text-right">{horas(m.minutos)}</span>
      </span>
    </summary>
    <ul aria-label={`Assuntos de ${m.nome}`} className="mb-4 divide-y divide-border rounded-[12px] bg-muted px-5">
      {m.assuntos.map(a => <LinhaAssunto key={a.id} assunto={a} />)}
    </ul>
  </details>
);

/** Metas de questões e revisão do plano inteiro; a store só guarda as recentes. */
const useMetasDoPlano = (studyPlanId?: string) => {
  const [metas, setMetas] = useState<MetaEtapa[]>([]);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    if (!studyPlanId) return;
    let ativo = true;
    setMetas([]);
    setFalhou(false);
    getMetasEtapas(studyPlanId)
      .then(dados => ativo && setMetas(dados))
      .catch(erro => {
        console.error('Falha ao carregar as metas do progresso:', erro);
        if (ativo) setFalhou(true);
      });
    return () => { ativo = false; };
  }, [studyPlanId]);
  return { metas, falhou };
};

const Estatisticas: React.FC<{ setActiveView: (view: string) => void }> = ({ setActiveView }) => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const bloqueado = useSubscriptionStore(state => state.planType === 'free');
  const { disciplinas, loading } = useDisciplinasStore();
  const sessoes = useEstudosStore(state => state.sessoes);
  const revisoes = useRevisoesStore(state => state.revisoes);
  const { metas, falhou } = useMetasDoPlano(editalId);
  const { numero: termino, tarde } = usePrevisao();
  const [ordem, setOrdem] = useState<Ordem>('atrasadas');
  const { geral, materias } = useMemo(() => resumirPlano({ disciplinas, sessoes, revisoes, metas }), [disciplinas, sessoes, revisoes, metas]);

  if (!editalId) return <SemPlano titulo="Progresso do plano" />;
  if (materias.length === 0) return (
    <TopoDaTela titulo="Progresso do plano" texto={loading ? 'Carregando...' : 'Cadastre os assuntos do edital para acompanhar cada etapa.'}>
      {!loading && <Button onClick={() => setActiveView('edital')}>Abrir o edital</Button>}
    </TopoDaTela>
  );

  const faltam = geral.teoria.total - geral.teoria.feitos;
  const fraca = materias.filter(m => m.questoesFeitas >= 10).sort(COMPARAR.erros)[0];
  const lista = [...materias].sort((a, b) => COMPARAR[ordem](a, b) || a.nome.localeCompare(b.nome));

  return (
    <div data-tutorial="estatisticas-content" className="text-[17px]">
      <section aria-label="Resumo do plano" className="rounded-[12px] bg-painel px-5 py-7 text-white sm:px-10 sm:py-9">
        <h1 className="titulo-tela">Você já estudou {feito(geral.teoria)}% do edital</h1>
        {fraca && <p className="mt-3 text-lg text-painel-suave">Onde você mais erra: {fraca.nome}, com {fraca.acertos}% de acertos.</p>}
        <NumerosDoPainel
          itens={[
            { valor: String(geral.teoria.feitos), texto: `de ${plural(geral.teoria.total, 'assunto', 'assuntos')} ${geral.teoria.feitos === 1 ? 'estudado' : 'estudados'}` },
            { valor: String(faltam), texto: faltam === 1 ? 'assunto por estudar' : 'assuntos por estudar' },
            { valor: horas(materias.reduce((soma, m) => soma + m.minutos, 0)), texto: 'de estudo nas matérias' },
            ...(termino ? [termino] : []),
          ]}
        />
        {tarde && (
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-white px-5 py-3 text-[#14161F]">
            <p className="min-w-0 flex-1 basis-60">Neste ritmo, o plano não termina antes da prova.</p>
            <button type="button" className="min-h-11 font-semibold text-[#1F2F9E] hover:underline" onClick={() => setActiveView('ajustar')}>Ver como dar tempo</button>
          </div>
        )}
      </section>

      {falhou && (
        <p role="status" className="mt-5 rounded-[12px] bg-muted px-5 py-3">
          Não foi possível carregar suas atividades. As de questões e de revisão ficaram fora desta conta.
        </p>
      )}
      <PremiumFeatureWrapper isLocked={bloqueado} requiredPlan="pro" feature="Veja o que falta de teoria, questões e revisões em cada matéria">
        <div className="mt-6 grid gap-4 sm:grid-cols-3 sm:gap-5">
          <Etapa nome="Teoria" cor="bg-grafico-teoria" contagem={geral.teoria} texto={`${geral.teoria.feitos} de ${plural(geral.teoria.total, 'assunto', 'assuntos')}`} />
          <Etapa nome="Questões" cor="bg-grafico-questoes" contagem={geral.questoes} texto={`${geral.questoes.feitos} de ${plural(geral.questoes.total, 'assunto', 'assuntos')} com questões`} />
          <Etapa nome="Revisões" cor="bg-grafico-revisao" contagem={geral.revisoes} texto={geral.revisoes.total ? `${geral.revisoes.feitos} de ${geral.revisoes.total} feitas` : 'Nenhuma marcada'} />
        </div>

        <section aria-labelledby="suas-materias">
          <div className="mt-9 flex flex-wrap items-center justify-between gap-3">
            <h2 id="suas-materias" className="text-[26px] font-bold tracking-[-0.01em]">{materias.length === 1 ? 'Sua matéria' : `Suas ${materias.length} matérias`}</h2>
            <Escolha rotulo="Ordem das matérias" opcoes={ORDENS} valor={ordem} onChange={setOrdem} />
          </div>
          <div aria-hidden="true" className={`mt-5 hidden gap-x-4 pb-2 text-[15px] text-muted-foreground lg:grid ${GRADE}`}>
            <span>Matéria</span><span>Assuntos estudados</span><span className="text-right">Questões</span><span className="text-right">Acertos</span><span className="text-right">Revisões</span><span className="text-right">Tempo</span>
          </div>
          <div className="mt-4 border-t-2 border-foreground lg:mt-0">
            {lista.map(m => <LinhaMateria key={m.id} materia={m} />)}
          </div>
        </section>
      </PremiumFeatureWrapper>
    </div>
  );
};

export default Estatisticas;
