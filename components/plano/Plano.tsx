import React, { useState } from 'react';
import { useEditalSync } from '../../hooks/useEditalSync';
import { usePlanoDoDia } from '../../hooks/usePlanoDoDia';
import { useEditalStore } from '../../stores/useEditalStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useModalStore } from '../../stores/useModalStore';
import { useSubscriptionStore } from '../../stores/useSubscriptionStore';
import { TopoDaTela } from '../estudar/pecas';
import { HorasModal } from '../ModaisPlano';
import PremiumFeatureWrapper from '../PremiumFeatureWrapper';
import PrevisaoTermino from '../PrevisaoTermino';
import { Card } from '../shadcn/card';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import AjustarPlano from './AjustarPlano';
import EditalPlano from './EditalPlano';
import Semana from './Semana';

const TITULO = { semana: 'Minha semana', edital: 'Edital', ajustar: 'Ajustar plano' };

/** As telas do plano: a semana, o edital e os ajustes. */
const Plano: React.FC<{ ver: keyof typeof TITULO }> = ({ ver }) => {
  useEditalSync();
  const edital = useEditalStore(state => state.editalAtivo);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());
  usePlanoDoDia(bloqueado ? undefined : edital?.id);
  const { openRegisterEditalModal, openConviteModal } = useModalStore();
  const { studyPlanId, loading, erro, minutosPorDia, precisaHoras, metas, carregar } = useMetasStore();
  const [horas, setHoras] = useState(false);

  const conteudo = () => {
    if (!edital) {
      return (
        <>
          <TopoDaTela titulo="Seu plano começa no edital" texto="Cadastre o concurso ou entre com o código do seu mentor." />
          <div className="mt-7 flex flex-wrap gap-3">
            <Button onClick={openRegisterEditalModal}>Cadastrar edital</Button>
            <Button variant="outline" onClick={openConviteModal}>Tenho um código do mentor</Button>
          </div>
        </>
      );
    }
    if (ver === 'edital') {
      return <><TopoDaTela titulo={TITULO.edital} texto="As matérias e os assuntos da prova. Marque o que você já estudou." /><EditalPlano /></>;
    }
    const topo = <TopoDaTela titulo={TITULO[ver]} />;
    if (bloqueado) {
      return <>{topo}<div className="mt-7"><PremiumFeatureWrapper isLocked requiredPlan="premium" feature="Veja o que estudar em cada dia"><Skeleton className="h-72 w-full" /></PremiumFeatureWrapper></div></>;
    }
    if (studyPlanId === edital.id && erro) {
      return (
        <>
          {topo}
          <p className="mt-6">Seu plano não abriu. Confira a internet.</p>
          <Button className="mt-4" onClick={() => carregar(edital.id)}>Tentar de novo</Button>
        </>
      );
    }
    if (studyPlanId !== edital.id || (loading && !minutosPorDia && metas.length === 0)) return <>{topo}<Skeleton className="mt-7 h-72 w-full" /></>;
    if (ver === 'ajustar') {
      return (
        <>
          <TopoDaTela titulo={TITULO.ajustar} texto="Nada muda até você confirmar." />
          <AjustarPlano />
          <Card as="div" className="mt-6 p-6"><PrevisaoTermino /></Card>
        </>
      );
    }
    if (precisaHoras || !minutosPorDia) {
      return (
        <>
          {topo}
          <p className="mt-6 max-w-prose">Diga quanto tempo você tem em cada dia e o Eleva monta a semana.</p>
          <Button className="mt-4" onClick={() => setHoras(true)}>Definir horas</Button>
        </>
      );
    }
    return <Semana key={edital.id} />;
  };

  return (
    <div className="text-[17px]">
      {conteudo()}
      <Modal isOpen={horas} onClose={() => setHoras(false)} size="md">{horas && <HorasModal onClose={() => setHoras(false)} />}</Modal>
    </div>
  );
};

export default Plano;
