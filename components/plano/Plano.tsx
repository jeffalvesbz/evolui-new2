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
import Horarios from './Horarios';
import Materiais from './Materiais';
import Materias from './Materias';
import Semana from './Semana';

const TITULO = { semana: 'Minha semana', edital: 'Edital', materias: 'Matérias', horarios: 'Horários', materiais: 'Materiais', ajustar: 'Ajustar plano' };

/** As telas do plano. O ciclo tem a sua, porque carrega de outro jeito. */
const Plano: React.FC<{ ver: keyof typeof TITULO }> = ({ ver }) => {
  useEditalSync();
  const edital = useEditalStore(state => state.editalAtivo);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());
  usePlanoDoDia(bloqueado ? undefined : edital?.id);
  const { openRegisterEditalModal, openConviteModal } = useModalStore();
  const { studyPlanId, loading, erro, minutosPorDia, precisaHoras, metas, carregar } = useMetasStore();
  const [horas, setHoras] = useState(false);
  const [novaMateria, setNovaMateria] = useState(false);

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
      return <EditalPlano />;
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
    if (ver === 'horarios') return <Horarios key={edital.id} />;
    if (ver === 'materiais') return <><TopoDaTela titulo={TITULO.materiais} texto="Aulas, cadernos de questões e dicas que o mentor ligou a cada assunto." /><Materiais key={edital.id} /></>;
    if (ver === 'materias') {
      return (
        <>
          <TopoDaTela titulo={TITULO.materias} texto="O que entra no plano e as etapas de cada matéria. As chaves valem na hora.">
            <Button onClick={() => setNovaMateria(true)}>Adicionar matéria</Button>
          </TopoDaTela>
          <Materias key={edital.id} nova={novaMateria} onFecharNova={() => setNovaMateria(false)} />
        </>
      );
    }
    if (ver === 'ajustar') {
      return (
        <>
          <TopoDaTela titulo={TITULO.ajustar} texto="Nada muda até você confirmar." />
          <AjustarPlano />
          <Card as="div" className="mt-8 p-6"><PrevisaoTermino /></Card>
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
