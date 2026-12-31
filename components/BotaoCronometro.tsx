import React from 'react';
import { useEstudosStore } from '../stores/useEstudosStore';
import { TimerIcon } from './icons';

/** Inicia o cronômetro de qualquer tela. Some quando já há um estudo em andamento. */
const BotaoCronometro: React.FC = () => {
  const emAndamento = useEstudosStore(state => !!state.sessaoAtual);
  const iniciar = useEstudosStore(state => state.iniciarSessaoInteligente);
  if (emAndamento) return null;
  return (
    <button
      type="button"
      onClick={iniciar}
      aria-label="Iniciar cronômetro"
      title="Iniciar cronômetro"
      className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-marca text-marca-foreground shadow-xl transition active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:bottom-6 lg:right-6"
    >
      <TimerIcon className="h-7 w-7" />
    </button>
  );
};

export default BotaoCronometro;
