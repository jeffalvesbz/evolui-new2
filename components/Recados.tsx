import React, { useState } from 'react';
import { useEditalStore } from '../stores/useEditalStore';
import { useMentoriaStore } from '../stores/useMentoriaStore';
import { TopoDaTela } from './estudar/pecas';
import { AvisosMentor, ItemRecado, RestaurarModal } from './Mentoria';
import { Card } from './shadcn/card';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';

/** O que o mentor escreveu e a volta ao plano dele. */
const Recados: React.FC = () => {
  const planoId = useEditalStore(state => state.editalAtivo?.id);
  const store = useMentoriaStore();
  const [restaurando, setRestaurando] = useState(false);
  const mentoria = store.planoId === planoId ? store.mentoria : null;
  const lidos = mentoria?.recados.filter(r => !r.novo) ?? [];

  if (!mentoria) return <TopoDaTela titulo="Recados do mentor" texto="Este plano não veio de um mentor." />;
  return (
    <div className="text-[17px]">
      <TopoDaTela titulo="Recados do mentor" texto={`Plano: ${mentoria.cargo}`}>
        <Button variant="outline" onClick={() => setRestaurando(true)}>Voltar ao plano do mentor</Button>
      </TopoDaTela>
      <div className="mt-6 max-w-3xl space-y-5">
        <AvisosMentor />
        {lidos.length > 0 && <Card className="p-6"><ul className="divide-y divide-border">{lidos.map(r => <ItemRecado key={r.id} recado={r} />)}</ul></Card>}
        {mentoria.recados.length === 0 && <p className="text-muted-foreground">Seu mentor ainda não mandou recados.</p>}
      </div>
      <Modal isOpen={restaurando} onClose={() => setRestaurando(false)} size="md">
        {restaurando && <RestaurarModal onClose={() => setRestaurando(false)} />}
      </Modal>
    </div>
  );
};

export default Recados;
