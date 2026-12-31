import React, { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useEditalSync } from '../hooks/useEditalSync';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useMetasStore } from '../stores/useMetasStore';
import { useModalStore } from '../stores/useModalStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { useUiStore } from '../stores/useUiStore';
import { addDaysISO, getSaoPauloDateISO, parseLocalDateISO } from '../utils/dateUtils';
import { compararMetas, diaOcupado, getDiaSemana, pausadoDesde, type MetaDiaria, type MinutosPorDia } from '../utils/metasDiarias';
import { formatarMinutos } from '../utils/planoCargo';
import { resumirSemana, type DiaDaSemana } from '../utils/semana';
import FilaMetas from './FilaMetas';
import { XIcon } from './icons';
import { AvisosMentor, CartaoMentor } from './Mentoria';
import { AdiantarModal, EditarModal, HorasModal, PausarModal, type ProximoDia } from './ModaisPlano';
import PremiumFeatureWrapper from './PremiumFeatureWrapper';
import PrevisaoTermino from './PrevisaoTermino';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Skeleton } from './ui/Skeleton';

const porExtenso = (iso: string, formato: string) => format(parseLocalDateISO(iso), formato, { locale: ptBR });
const DIA_CURTO = { seg: 'seg', ter: 'ter', qua: 'qua', qui: 'qui', sex: 'sex', sab: 'sáb', dom: 'dom' };

/** Carrega o plano e volta a carregar quando o dia vira com a aba aberta. */
const usePlanoDoDia = (studyPlanId?: string) => {
  const carregar = useMetasStore(state => state.carregar);
  useEffect(() => {
    if (!studyPlanId) return;
    carregar(studyPlanId);
    const verificarDia = () => {
      if (!document.hidden && getSaoPauloDateISO() !== useMetasStore.getState().hoje) carregar(studyPlanId);
    };
    document.addEventListener('visibilitychange', verificarDia);
    const intervalo = window.setInterval(verificarDia, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', verificarDia);
      window.clearInterval(intervalo);
    };
  }, [studyPlanId, carregar]);
};

const Titulo: React.FC<{ titulo: string; children?: React.ReactNode }> = ({ titulo, children }) => (
  <header>
    <h1 className="titulo-tela">{titulo}</h1>
    {children && <div className="mt-3 max-w-prose text-lg text-muted-foreground">{children}</div>}
  </header>
);

const SuaSemana: React.FC<{ semana: DiaDaSemana[]; hoje: string; minutosPorDia: MinutosPorDia }> = ({ semana, hoje, minutosPorDia }) => (
  <section>
    <h2 className="mb-3 text-xl font-bold">Sua semana</h2>
    <ul>
      {semana.map(({ iso, dia, feitas, faltam, minutos }) => {
        const ehHoje = iso === hoje;
        return (
          <li key={iso} className={`flex min-h-9 items-center gap-3.5 ${ehHoje ? 'font-extrabold' : 'text-muted-foreground'}`}>
            <span className="w-10 shrink-0">{DIA_CURTO[dia]}</span>
            <span role="img" aria-label={`${feitas} feitas, ${faltam} a fazer`} className="flex min-w-0 flex-wrap gap-1.5">
              {Array.from({ length: feitas + faltam }, (_, i) => (
                <span key={i} className={`h-[18px] w-[18px] rounded-full border-2 ${i < feitas ? 'border-primary bg-primary' : 'border-marca'}`} />
              ))}
            </span>
            <span className="ml-auto shrink-0">{ehHoje ? 'hoje' : minutos ? formatarMinutos(minutos) : iso > hoje && !minutosPorDia[dia] ? 'folga' : ''}</span>
          </li>
        );
      })}
    </ul>
  </section>
);

const Dashboard: React.FC<{ setActiveView: (view: string) => void }> = ({ setActiveView }) => {
  useEditalSync();
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());
  usePlanoDoDia(bloqueado ? undefined : editalId);

  const sessoes = useEstudosStore(state => state.sessoes);
  const { openRegisterEditalModal, openConviteModal } = useModalStore();
  const abrirEstudoAvulso = useUiStore(state => state.openEstudoAvulso);
  const revisoes = useRevisoesStore(state => state.revisoes);
  const store = useMetasStore();
  const { hoje, minutosPorDia, ocupado } = store;
  const [modal, setModal] = useState<'horas' | 'pausar' | 'adiantar' | null>(null);
  const [editando, setEditando] = useState<MetaDiaria | null>(null);
  const [abertaId, setAbertaId] = useState<string | null | undefined>(undefined);

  const doPlano = store.studyPlanId === editalId;
  const pausado = doPlano ? pausadoDesde(store.pausas) : null;
  const { metas, proximas } = store;

  const semana = useMemo(() => resumirSemana(metas, proximas, sessoes, hoje), [metas, proximas, sessoes, hoje]);
  const { feitas, faltam, proximo } = useMemo(() => {
    const pendentes = metas.filter(m => m.status === 'pendente').sort(compararMetas);
    const futuras = pendentes.filter(m => m.data_planejada > hoje);
    const data = [...futuras.map(m => m.data_planejada), ...proximas.map(a => a.data)].sort()[0];
    const proximo: ProximoDia | null = data
      ? {
          nome: data === addDaysISO(hoje, 1) ? 'amanhã' : porExtenso(data, data <= addDaysISO(hoje, 6) ? 'EEEE' : "d 'de' MMMM"),
          metas: futuras.filter(m => m.data_planejada === data),
          atividades: proximas.filter(a => a.data === data),
        }
      : null;
    return {
      feitas: metas.filter(m => m.status === 'concluida' && m.data_conclusao === hoje).sort(compararMetas),
      faltam: pendentes.filter(m => m.data_planejada <= hoje),
      proximo,
    };
  }, [metas, proximas, hoje]);

  if (!editalId) {
    return (
      <div data-tutorial="dashboard-content" className="pt-6 lg:pt-10">
        <Titulo titulo="Comece pelo seu edital">
          <p>Cadastre o concurso e as matérias. O Eleva monta o que estudar em cada dia. Se você tem um mentor, use o código que ele passou.</p>
        </Titulo>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={openRegisterEditalModal} data-tutorial="edital-manage-button">Cadastrar edital</Button>
          <Button variant="outline" onClick={openConviteModal}>Tenho um código do mentor</Button>
        </div>
      </div>
    );
  }

  const data = porExtenso(hoje, "EEEE, d 'de' MMMM").replace(/^./, c => c.toUpperCase()).replace('-feira', '');
  const capacidade = minutosPorDia?.[getDiaSemana(hoje)] ?? 0;
  const total = feitas.length + faltam.length;
  const planejado = [...feitas, ...faltam].reduce((t, m) => t + (diaOcupado(m) ? m.minutos : 0), 0);
  const passa = capacidade && faltam.length ? planejado - capacidade : 0;
  const semHoras = store.precisaHoras || !minutosPorDia;
  const podeAdiantar = store.motorAtivo && !!proximo && !semHoras;
  const nadaPlanejado = metas.every(m => m.status !== 'pendente') && proximas.length === 0;
  const fechar = () => setModal(null);
  // As que nasceram fora do plano não estão na lista do dia
  const naFila = new Set(metas.map(m => m.revisao_id));
  const revisoesFora = revisoes.filter(r => r.status !== 'concluida' && r.data_prevista.slice(0, 10) <= hoje && !naFila.has(r.id)).length;

  const conteudo = () => {
    if (bloqueado) {
      return (
        <PremiumFeatureWrapper isLocked requiredPlan="premium" feature="Veja o que estudar em cada dia">
          <Skeleton className="h-72 w-full" />
        </PremiumFeatureWrapper>
      );
    }
    if (doPlano && store.erro) {
      return (
        <>
          <Titulo titulo="Seu dia não abriu"><p>Confira a internet e tente de novo.</p></Titulo>
          <Button className="mt-6" onClick={() => store.carregar(editalId)}>Tentar de novo</Button>
        </>
      );
    }
    if (!doPlano || (store.loading && !minutosPorDia && metas.length === 0)) {
      return (
        <div role="status" aria-label="Carregando seu dia" className="space-y-4">
          <Skeleton className="h-14 w-3/4" />
          <Skeleton className="h-64 w-full" />
        </div>
      );
    }
    if (pausado) {
      const dias = Math.round((Date.parse(hoje) - Date.parse(pausado)) / 86_400_000);
      return (
        <>
          <Titulo titulo="Plano pausado">
            <p>
              {dias > 0
                ? `Desde ${porExtenso(pausado, "d 'de' MMMM")}. Nada atrasou. Ao retomar, tudo vai ${dias} ${dias === 1 ? 'dia' : 'dias'} para a frente.`
                : 'Nada atrasa até você retomar.'}
            </p>
          </Titulo>
          <Button className="mt-6" loading={ocupado} onClick={store.retomar}>Retomar plano</Button>
        </>
      );
    }
    if (semHoras) {
      return (
        <>
          <Titulo titulo="Quanto você estuda por dia?"><p>Diga o tempo de cada dia e o Eleva distribui as atividades.</p></Titulo>
          <Button className="mt-6" onClick={() => setModal('horas')}>Definir horas</Button>
        </>
      );
    }

    const titulo = faltam.length
      ? `${faltam.length === 1 ? 'Falta' : 'Faltam'} ${faltam.length} de ${total}`
      : feitas.length ? 'Tudo feito por hoje' : capacidade ? 'Nada para hoje' : 'Hoje é folga';
    return (
      <>
        <Titulo titulo={titulo}>
          <p>{data}. {capacidade ? `Você reservou ${formatarMinutos(capacidade)} para estudar.` : total ? 'Seu dia de folga.' : ''}</p>
          {passa > 0 && <p className="text-destructive">As atividades passam {formatarMinutos(passa)} desse tempo.</p>}
          <p className="mt-1 flex flex-wrap gap-x-5 text-base">
            <button type="button" className="link min-h-11" onClick={() => setModal('horas')}>Mudar horas</button>
            <button type="button" className="link min-h-11" onClick={() => setModal('pausar')}>Pausar plano</button>
          </p>
        </Titulo>

        {store.aviso && (
          <div role="status" className="mt-5 flex items-center gap-3 rounded-md bg-accent py-1.5 pl-5 pr-1.5 text-accent-foreground">
            <p className="flex-1 py-1.5">{store.aviso}</p>
            <button type="button" onClick={store.dispensarAviso} aria-label="Fechar aviso" className="flex h-11 w-11 shrink-0 items-center justify-center">
              <XIcon className="h-5 w-5" />
            </button>
          </div>
        )}

        {total > 0 && (
          <div className="mt-7">
            <FilaMetas metas={[...feitas, ...faltam]} hoje={hoje} abertaId={abertaId} onAbrir={setAbertaId} onEditar={setEditando} />
          </div>
        )}
        {nadaPlanejado && faltam.length === 0 && (
          <div className="mt-7">
            <p className="max-w-prose">Não há mais nada no plano. Monte a semana ou crie um ciclo com suas matérias.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button onClick={() => setActiveView('ciclos')}>Criar um ciclo</Button>
              <Button variant="outline" onClick={() => setActiveView('planejamento')}>Montar a semana</Button>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 sm:pl-16">
          {podeAdiantar && (faltam.length ? (
            <button type="button" className="link min-h-12" onClick={() => setModal('adiantar')}>Adiantar {proximo.nome}</button>
          ) : (
            <Button onClick={() => setModal('adiantar')}>Adiantar {proximo.nome}</Button>
          ))}
          <button type="button" className="link min-h-12" onClick={abrirEstudoAvulso}>Estudei outra coisa</button>
        </div>
      </>
    );
  };

  return (
    <div data-tutorial="dashboard-content" className="flex flex-col gap-12 pt-4 text-[17px] lg:flex-row lg:gap-14 lg:pt-10">
      <div className="min-w-0 flex-1">{conteudo()}</div>
      <aside className="flex shrink-0 flex-col gap-10 lg:w-[300px]">
        <AvisosMentor />
        {!bloqueado && doPlano && !store.erro && !pausado && !semHoras && <SuaSemana semana={semana} hoje={hoje} minutosPorDia={minutosPorDia} />}
        {revisoesFora > 0 && (
          <button type="button" className="link min-h-11 text-left" onClick={() => setActiveView('revisoes')}>
            {revisoesFora === 1 ? '1 revisão avulsa para fazer' : `${revisoesFora} revisões avulsas para fazer`}
          </button>
        )}
        <PrevisaoTermino />
        <CartaoMentor />
      </aside>

      <Modal isOpen={modal === 'horas'} onClose={fechar} size="md">
        {modal === 'horas' && <HorasModal onClose={fechar} />}
      </Modal>
      <Modal isOpen={modal === 'pausar'} onClose={fechar} size="sm">
        {modal === 'pausar' && <PausarModal onClose={fechar} />}
      </Modal>
      <Modal isOpen={modal === 'adiantar' && !!proximo} onClose={fechar} size="md">
        {modal === 'adiantar' && proximo && <AdiantarModal proximo={proximo} onClose={fechar} />}
      </Modal>
      <Modal isOpen={!!editando} onClose={() => setEditando(null)} size="sm">
        {editando && <EditarModal key={editando.id} meta={editando} onClose={() => setEditando(null)} />}
      </Modal>
    </div>
  );
};

export default Dashboard;
