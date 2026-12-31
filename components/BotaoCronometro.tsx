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
      className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-destructive text-white dark:text-background transition active:translate-y-px lg:bottom-8 lg:right-8 lg:h-16 lg:w-16"
    >
      <TimerIcon className="h-7 w-7" />
    </button>
  );
};

export default BotaoCronometro;
