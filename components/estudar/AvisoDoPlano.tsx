import React from 'react';
import { useMetasStore } from '../../stores/useMetasStore';
import { XIcon } from '../icons';

/** O que o replanejamento mudou desde a última visita. */
const AvisoDoPlano: React.FC = () => {
  const { aviso, dispensarAviso } = useMetasStore();
  if (!aviso) return null;
  return (
    <div role="status" className="mb-5 flex items-center gap-3 rounded-[12px] bg-accent py-1.5 pl-5 pr-1.5 text-accent-foreground">
      <p className="flex-1 py-1.5">{aviso}</p>
      <button type="button" onClick={dispensarAviso} aria-label="Fechar aviso" className="flex h-11 w-11 shrink-0 items-center justify-center">
        <XIcon className="h-5 w-5" />
      </button>
    </div>
  );
};

export default AvisoDoPlano;
