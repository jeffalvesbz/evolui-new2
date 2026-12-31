import React, { useMemo, useState } from 'react';
import { addDays, differenceInCalendarDays, format, startOfWeek } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useEditalSync } from '../hooks/useEditalSync';
import { useAuthStore } from '../stores/useAuthStore';
import { useDailyGoalStore } from '../stores/useDailyGoalStore';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useModalStore } from '../stores/useModalStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { getSaoPauloDateISO, parseLocalDateISO } from '../utils/dateUtils';
import { useUnifiedStreak } from '../utils/unifiedStreakCalculator';
import FilaMetas from './FilaMetas';
import { AvisosMentor, CartaoMentor } from './Mentoria';
import { ArrowRightIcon, CalendarDaysIcon, FlameIcon, PlusIcon } from './icons';
import PremiumFeatureWrapper from './PremiumFeatureWrapper';
import PrevisaoTermino from './PrevisaoTermino';
import { Button } from './ui/Button';

const METAS_DIARIAS = [60, 90, 120, 150, 180, 210, 240, 300, 360, 420, 480, 540, 600, 660, 720];

const formatarDuracao = (minutos: number) => {
  const total = Math.max(0, Math.round(minutos));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h}h${m ? ` ${m}min` : ''}` : `${m}min`;
};
const diaDe = (data?: string | null) => (data ?? '').split('T')[0];

const Painel: React.FC<{ titulo: string; acao?: { label: string; onClick: () => void }; children: React.ReactNode }> = ({ titulo, acao, children }) => (
  <section className="h-full rounded-2xl border border-border bg-card p-5 sm:p-6">
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {acao && (
        <button type="button" onClick={acao.onClick} className="shrink-0 text-sm font-medium text-primary underline-offset-4 hover:underline">
          {acao.label}
        </button>
      )}
    </div>
    {children}
  </section>
);

const DataDaProva: React.FC<{ hoje: string }> = ({ hoje }) => {
  const editalAtivo = useEditalStore(state => state.editalAtivo);
  const updateEdital = useEditalStore(state => state.updateEdital);
  const [data, setData] = useState<string | null>(null);
  if (!editalAtivo) return null;

  const atual = diaDe(editalAtivo.data_alvo);
  if (data !== null) {
    const salvar = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!data) return;
      try {
        await updateEdital(editalAtivo.id, { data_alvo: data });
        setData(null);
      } catch (erro) {
        console.error('Erro ao atualizar data da prova:', erro);
      }
    };
    return (
      <form onSubmit={salvar} className="flex flex-wrap items-center gap-2">
        <input
          type="date"
          aria-label="Data da prova"
          value={data}
          onChange={e => setData(e.target.value)}
          className="h-9 rounded-lg border border-border bg-input px-3 text-[15px]"
        />
        <Button size="sm" type="submit">Salvar</Button>
        <Button size="sm" type="button" variant="ghost" onClick={() => setData(null)}>Cancelar</Button>
      </form>
    );
  }

  const dias = atual ? differenceInCalendarDays(parseLocalDateISO(atual), parseLocalDateISO(hoje)) : null;
  const texto =
    dias === null ? 'Definir data da prova'
    : dias > 1 ? `Faltam ${dias} dias para a prova`
    : dias === 1 ? 'A prova é amanhã'
    : dias === 0 ? 'A prova é hoje'
    : 'A data da prova já passou';
  return (
    <button
      type="button"
      onClick={() => setData(atual)}
      title="Alterar data da prova"
      className="inline-flex items-center gap-2 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
    >
      <CalendarDaysIcon className="h-5 w-5" />
      {texto}
    </button>
  );
};

const GraficoSemana: React.FC<{ dias: { iso: string; data: Date; minutos: number }[]; meta: number; hoje: string }> = ({ dias, meta, hoje }) => {
  const teto = Math.max(meta, ...dias.map(d => d.minutos), 1) * 1.1;
  return (
    <div>
      <ol className="relative grid h-44 grid-cols-7 gap-2 sm:gap-3">
        {meta > 0 && (
          <li aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted-foreground/60" style={{ bottom: `${(meta / teto) * 100}%` }} />
        )}
        {dias.map(d => (
          <li key={d.iso} className="group relative flex items-end justify-center" tabIndex={0} aria-label={`${format(d.data, 'EEEE', { locale: ptBR })}: ${formatarDuracao(d.minutos)}`}>
            <div
              className={`w-full max-w-9 rounded-t ${d.minutos === 0 ? 'bg-border' : d.iso === hoje ? 'bg-marca' : 'bg-primary'}`}
              style={{ height: d.minutos === 0 ? 3 : `${(d.minutos / teto) * 100}%` }}
            />
            <span className="pointer-events-none absolute -top-1 z-10 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 group-hover:opacity-100 group-focus:opacity-100">
              {formatarDuracao(d.minutos)}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-2 grid grid-cols-7 gap-2 text-center text-sm text-muted-foreground sm:gap-3" aria-hidden>
        {dias.map(d => (
          <span key={d.iso} className={d.iso === hoje ? 'font-semibold text-foreground' : ''}>{['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.data.getDay()]}</span>
        ))}
      </div>
    </div>
  );
};

const Dashboard: React.FC<{ setActiveView: (view: string) => void }> = ({ setActiveView }) => {
  useEditalSync();
  const user = useAuthStore(state => state.user);
  const editalAtivo = useEditalStore(state => state.editalAtivo);
  const sessoes = useEstudosStore(state => state.sessoes);
  const registrarEstudo = useEstudosStore(state => state.abrirModalEstudoManual);
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const revisoes = useRevisoesStore(state => state.revisoes);
  const criarEdital = useModalStore(state => state.openRegisterEditalModal);
  const usarConvite = useModalStore(state => state.openConviteModal);
  const { goalMinutes, setGoalMinutes } = useDailyGoalStore();
  const { streak } = useUnifiedStreak();

  const { planType, hasActiveSubscription, isTrialActive } = useSubscriptionStore();
  const ativo = hasActiveSubscription() || isTrialActive();
  const bloqueado = planType === 'free' || (!ativo && planType !== 'premium');

  const hoje = getSaoPauloDateISO();
  const dataHoje = parseLocalDateISO(hoje);

  const semana = useMemo(() => {
    const inicio = startOfWeek(parseLocalDateISO(hoje), { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => {
      const data = addDays(inicio, i);
      const iso = format(data, 'yyyy-MM-dd');
      const segundos = sessoes.filter(s => diaDe(s.data_estudo) === iso).reduce((t, s) => t + (s.tempo_estudado || 0), 0);
      return { iso, data, minutos: Math.round(segundos / 60) };
    });
  }, [sessoes, hoje]);

  const assuntos = useMemo(
    () => new Map(disciplinas.flatMap(d => d.topicos.map(t => [t.id, { assunto: t.titulo, disciplina: d.nome }] as const))),
    [disciplinas]
  );

  const porDisciplina = useMemo(() => {
    const dias = new Set(semana.map(d => d.iso));
    const total = new Map<string, number>();
    for (const s of sessoes) {
      if (!dias.has(diaDe(s.data_estudo))) continue;
      const nome = assuntos.get(s.topico_id)?.disciplina ?? 'Outros';
      total.set(nome, (total.get(nome) ?? 0) + (s.tempo_estudado || 0) / 60);
    }
    return [...total].map(([nome, minutos]) => ({ nome, minutos })).sort((a, b) => b.minutos - a.minutos);
  }, [sessoes, semana, assuntos]);

  const recentes = useMemo(
    () => [...sessoes].sort((a, b) => diaDe(b.data_estudo).localeCompare(diaDe(a.data_estudo))).slice(0, 5),
    [sessoes]
  );

  const pendentes = revisoes.filter(r => r.status !== 'concluida');
  const revisoesHoje = pendentes.filter(r => diaDe(r.data_prevista) === hoje).length;
  const revisoesAtrasadas = pendentes.filter(r => diaDe(r.data_prevista) < hoje).length;

  const minutosHoje = semana.find(d => d.iso === hoje)?.minutos ?? 0;
  const totalSemana = semana.reduce((t, d) => t + d.minutos, 0);
  const meta = typeof goalMinutes === 'number' ? goalMinutes : 0;
  const opcoesMeta = METAS_DIARIAS.includes(meta) || !meta ? METAS_DIARIAS : [...METAS_DIARIAS, meta].sort((a, b) => a - b);
  const percentual = meta ? Math.min(100, Math.round((minutosHoje / meta) * 100)) : 0;
  const maiorDisciplina = porDisciplina[0]?.minutos ?? 1;

  return (
    <div data-tutorial="dashboard-content" className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
            {format(dataHoje, "EEEE, d 'de' MMMM", { locale: ptBR }).replace(/^./, c => c.toUpperCase())}
          </h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {user?.name && <p className="text-muted-foreground">Olá, {user.name.split(' ')[0]}</p>}
            <DataDaProva hoje={hoje} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="bg-card" onClick={criarEdital} data-tutorial="edital-manage-button">Novo edital</Button>
          <Button size="sm" leftIcon={<PlusIcon className="h-4 w-4" weight="bold" />} onClick={registrarEstudo}>Registrar estudo</Button>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        {editalAtivo ? (
          <div className="min-w-0">
            <AvisosMentor />
            <FilaMetas />
          </div>
        ) : (
          <section className="rounded-3xl bg-mata p-8 text-mata-foreground">
            <h2 className="mb-2 text-2xl font-semibold">Comece pelo seu edital</h2>
            <p className="mb-5 max-w-md text-mata-foreground/80">Cadastre o concurso e as disciplinas. A partir deles o Eleva monta sua trilha e a fila de metas de cada dia.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="marca" onClick={criarEdital}>Cadastrar edital</Button>
              <Button variant="ghost" className="border border-mata-foreground/30 text-mata-foreground hover:bg-mata-foreground/10" onClick={usarConvite}>
                Tenho um código do mentor
              </Button>
            </div>
          </section>
        )}

        <aside className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-lg font-semibold">Estudado hoje</h2>
            <p className="mt-2 font-display text-4xl font-bold tabular-nums">{formatarDuracao(minutosHoje)}</p>
            <div className="my-3 h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Meta diária" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentual}>
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percentual}%` }} />
            </div>
            <label className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
              Meta diária
              <select
                value={meta}
                onChange={e => setGoalMinutes(Number(e.target.value))}
                className="h-9 rounded-lg border border-border bg-input px-2 text-sm font-medium text-foreground"
              >
                {!meta && <option value={0}>Definir</option>}
                {opcoesMeta.map(m => <option key={m} value={m}>{formatarDuracao(m)}</option>)}
              </select>
            </label>
            <p className="mt-3 flex items-center gap-2 border-t border-border pt-3 text-sm">
              <FlameIcon className={`h-5 w-5 ${streak ? 'text-primary' : 'text-muted-foreground'}`} weight={streak ? 'fill' : 'regular'} />
              {streak ? `${streak} ${streak === 1 ? 'dia seguido' : 'dias seguidos'} de estudo` : 'Estude hoje para começar uma sequência'}
            </p>
          </section>

          <PrevisaoTermino />

          <CartaoMentor />

          <button
            type="button"
            onClick={() => setActiveView('revisoes')}
            className="group rounded-2xl border border-border bg-card p-5 text-left transition-colors hover:border-primary"
          >
            <span className="flex items-center justify-between">
              <span className="font-display text-lg font-semibold">Revisões</span>
              <ArrowRightIcon className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </span>
            <span className="mt-2 block text-[15px]">
              {revisoesHoje ? `${revisoesHoje} para hoje` : 'Nenhuma para hoje'}
              {revisoesAtrasadas > 0 && (
                <span className="block font-medium text-destructive">{revisoesAtrasadas} {revisoesAtrasadas === 1 ? 'atrasada' : 'atrasadas'}</span>
              )}
            </span>
          </button>
        </aside>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <PremiumFeatureWrapper isLocked={bloqueado} requiredPlan="pro" feature="Veja quanto você estudou em cada dia da semana">
          <Painel titulo="Sua semana" acao={{ label: 'Ver desempenho', onClick: () => setActiveView('estatisticas') }}>
            <p className="mb-6 text-[15px] text-muted-foreground">
              {formatarDuracao(totalSemana)} de {formatarDuracao(meta * 7)}. A linha tracejada é a meta diária.
            </p>
            <GraficoSemana dias={semana} meta={meta} hoje={hoje} />
          </Painel>
        </PremiumFeatureWrapper>

        <PremiumFeatureWrapper isLocked={bloqueado} requiredPlan="pro" feature="Descubra em quais disciplinas seu tempo está indo">
          <Painel titulo="Tempo por disciplina">
            {porDisciplina.length === 0 ? (
              <p className="text-[15px] text-muted-foreground">Os estudos desta semana aparecem aqui, separados por disciplina.</p>
            ) : (
              <ul className="space-y-4">
                {porDisciplina.slice(0, 6).map(d => (
                  <li key={d.nome}>
                    <div className="mb-1.5 flex justify-between gap-3 text-[15px]">
                      <span className="truncate">{d.nome}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{formatarDuracao(d.minutos)}</span>
                    </div>
                    <div className="h-2.5 rounded-r bg-primary" style={{ width: `${Math.max(2, (d.minutos / maiorDisciplina) * 100)}%` }} />
                  </li>
                ))}
              </ul>
            )}
          </Painel>
        </PremiumFeatureWrapper>
      </div>

      <Painel titulo="Últimos estudos" acao={recentes.length ? { label: 'Ver histórico', onClick: () => setActiveView('historico') } : undefined}>
        {recentes.length === 0 ? (
          <p className="text-[15px] text-muted-foreground">Nenhum estudo registrado ainda. Inicie uma meta ou registre um estudo que você já fez.</p>
        ) : (
          <ul className="divide-y divide-border">
            {recentes.map(s => {
              const info = assuntos.get(s.topico_id);
              const questoes = (s.questoes_certas ?? 0) + (s.questoes_erradas ?? 0);
              return (
                <li key={s.id} className="flex items-baseline gap-4 py-3 first:pt-0 last:pb-0">
                  <span className="w-12 shrink-0 text-sm tabular-nums text-muted-foreground">{format(parseLocalDateISO(diaDe(s.data_estudo)), 'dd/MM')}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{info?.assunto ?? 'Estudo livre'}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {[info?.disciplina, questoes ? `${s.questoes_certas ?? 0} de ${questoes} questões certas` : null].filter(Boolean).join(', ')}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatarDuracao((s.tempo_estudado || 0) / 60)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Painel>
    </div>
  );
};

export default Dashboard;
