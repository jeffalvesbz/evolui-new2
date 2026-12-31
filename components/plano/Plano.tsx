import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEditalSync } from '../../hooks/useEditalSync';
import { usePlanoDoDia } from '../../hooks/usePlanoDoDia';
import { useEditalStore } from '../../stores/useEditalStore';
import { useMentoriaStore } from '../../stores/useMentoriaStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useModalStore } from '../../stores/useModalStore';
import { useSubscriptionStore } from '../../stores/useSubscriptionStore';
import { diasEntre } from '../../utils/metasDiarias';
import { HorasModal } from '../ModaisPlano';
import PremiumFeatureWrapper from '../PremiumFeatureWrapper';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import AjustarPlano from './AjustarPlano';
import EditalPlano from './EditalPlano';
import Semana from './Semana';
import { porExtenso } from './datas';

const contagem = (prova: string, hoje: string) => {
  const dias = diasEntre(hoje, prova);
  if (dias < 0) return 'A prova já passou.';
  if (dias === 0) return 'É hoje.';
  return dias === 1 ? 'Falta 1 dia.' : `Faltam ${dias} dias.`;
};

const Plano: React.FC<{ ver: 'semana' | 'edital' }> = ({ ver }) => {
  useEditalSync();
  const navigate = useNavigate();
  const edital = useEditalStore(state => state.editalAtivo);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());
  usePlanoDoDia(bloqueado ? undefined : edital?.id);
  const { openRegisterEditalModal, openConviteModal } = useModalStore();
  const { hoje, studyPlanId, loading, erro, minutosPorDia, precisaHoras, metas, carregar } = useMetasStore();
  const { mentoria, planoId, carregar: carregarMentoria } = useMentoriaStore();
  const [ajustando, setAjustando] = useState(false);
  const [horas, setHoras] = useState(false);
  const editalId = edital?.id;

  useEffect(() => {
    if (editalId) carregarMentoria(editalId);
  }, [editalId, carregarMentoria]);

  if (!edital) {
    return (
      <div className="pt-6 lg:pt-10">
        <h1 className="titulo-tela">Seu plano começa no edital</h1>
        <p className="mt-3 max-w-prose text-lg text-muted-foreground">Cadastre o concurso ou entre com o código do seu mentor.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={openRegisterEditalModal}>Cadastrar edital</Button>
          <Button variant="outline" onClick={openConviteModal}>Tenho um código do mentor</Button>
        </div>
      </div>
    );
  }

  const prova = (edital.data_alvo ?? '').split('T')[0];
  const doMentor = planoId === edital.id && !!mentoria;
  const pilula = (ativa: boolean) =>
    `min-h-11 rounded-full border-2 border-foreground px-[18px] text-base font-semibold ${ativa ? 'bg-foreground text-background' : 'hover:bg-muted'}`;

  const semana = () => {
    if (bloqueado) {
      return <PremiumFeatureWrapper isLocked requiredPlan="premium" feature="Veja o que estudar em cada dia"><Skeleton className="mt-9 h-72 w-full" /></PremiumFeatureWrapper>;
    }
    if (studyPlanId === edital.id && erro) {
      return (
        <div className="mt-9">
          <p>Sua semana não abriu. Confira a internet.</p>
          <Button className="mt-4" onClick={() => carregar(edital.id)}>Tentar de novo</Button>
        </div>
      );
    }
    if (studyPlanId !== edital.id || (loading && !minutosPorDia && metas.length === 0)) return <Skeleton className="mt-9 h-72 w-full" />;
    if (precisaHoras || !minutosPorDia) {
      return (
        <div className="mt-9">
          <p className="max-w-prose">Diga quanto tempo você tem em cada dia e o Eleva monta a semana.</p>
          <Button className="mt-4" onClick={() => setHoras(true)}>Definir horas</Button>
        </div>
      );
    }
    return <Semana key={edital.id} />;
  };

  return (
    <div className="pt-4 text-[17px] lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <header className="min-w-0">
          <h1 className="titulo-tela">{prova ? `Prova em ${porExtenso(prova)}` : 'Seu plano'}</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            {prova ? contagem(prova, hoje) : 'Ainda sem data de prova.'}{doMentor && ' Plano do mentor, que você pode mudar.'}
          </p>
        </header>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div role="group" aria-label="Ver" className="flex gap-2">
            <button type="button" aria-pressed={ver === 'semana'} className={pilula(ver === 'semana')} onClick={() => navigate('/planejamento')}>Semana</button>
            <button type="button" aria-pressed={ver === 'edital'} className={pilula(ver === 'edital')} onClick={() => navigate('/edital')}>Edital</button>
          </div>
          {!bloqueado && (
            <button type="button" aria-expanded={ajustando} onClick={() => setAjustando(!ajustando)} className="min-h-11 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground hover:bg-primary-dark">
              Ajustar plano
            </button>
          )}
        </div>
      </div>
      {ajustando && <AjustarPlano />}
      {ver === 'semana' ? semana() : <EditalPlano />}
      <Modal isOpen={horas} onClose={() => setHoras(false)} size="md">{horas && <HorasModal onClose={() => setHoras(false)} />}</Modal>
    </div>
  );
};

export default Plano;
