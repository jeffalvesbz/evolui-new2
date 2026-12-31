import React, { useState } from 'react';
import { useMetasStore } from '../../stores/useMetasStore';
import { useModalStore } from '../../stores/useModalStore';
import { diasEntre } from '../../utils/metasDiarias';
import { HorasModal } from '../ModaisPlano';
import { porExtenso } from '../plano/datas';
import PremiumFeatureWrapper from '../PremiumFeatureWrapper';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import { TopoDaTela } from './pecas';
import type { Dia } from './useDia';

/** O que aparece quando ainda não há um dia para mostrar. */
const AvisoDoDia: React.FC<{ dia: Dia }> = ({ dia: { estado, pausa, hoje, editalId } }) => {
  const { openRegisterEditalModal, openConviteModal } = useModalStore();
  const { carregar, retomar, ocupado } = useMetasStore();
  const [horas, setHoras] = useState(false);

  if (estado === 'sem-edital') {
    return (
      <>
        <TopoDaTela titulo="Comece pelo seu edital" texto="Cadastre o concurso e as matérias. O Eleva monta o que estudar em cada dia. Se você tem um mentor, use o código que ele passou." />
        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={openRegisterEditalModal} data-tutorial="edital-manage-button">Cadastrar edital</Button>
          <Button variant="outline" onClick={openConviteModal}>Tenho um código do mentor</Button>
        </div>
      </>
    );
  }
  if (estado === 'bloqueado') {
    return (
      <PremiumFeatureWrapper isLocked requiredPlan="premium" feature="Veja o que estudar em cada dia">
        <Skeleton className="h-72 w-full" />
      </PremiumFeatureWrapper>
    );
  }
  if (estado === 'erro') {
    return (
      <>
        <TopoDaTela titulo="Seu dia não abriu" texto="Confira a internet e tente de novo." />
        <Button className="mt-6" onClick={() => editalId && carregar(editalId)}>Tentar de novo</Button>
      </>
    );
  }
  if (estado === 'pausado' && pausa) {
    const dias = diasEntre(pausa.inicio, hoje);
    return (
      <>
        <TopoDaTela
          titulo="Plano pausado"
          texto={pausa.fim
            ? `Você volta em ${porExtenso(pausa.fim)}. Até lá, nada atrasa.`
            : dias > 0
              ? `Desde ${porExtenso(pausa.inicio)}. Nada atrasou. Ao retomar, tudo vai ${dias} ${dias === 1 ? 'dia' : 'dias'} para a frente.`
              : 'Nada atrasa até você retomar.'}
        />
        <Button className="mt-6" loading={ocupado} onClick={retomar}>{pausa.fim ? 'Voltar hoje' : 'Retomar plano'}</Button>
      </>
    );
  }
  if (estado === 'sem-horas') {
    return (
      <>
        <TopoDaTela titulo="Quanto você estuda por dia?" texto="Diga o tempo de cada dia e o Eleva distribui as atividades." />
        <Button className="mt-6" onClick={() => setHoras(true)}>Definir horas</Button>
        <Modal isOpen={horas} onClose={() => setHoras(false)} size="md">{horas && <HorasModal onClose={() => setHoras(false)} />}</Modal>
      </>
    );
  }
  return (
    <div role="status" aria-label="Carregando seu dia" className="space-y-4">
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
};

export default AvisoDoDia;
