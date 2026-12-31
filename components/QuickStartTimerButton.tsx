import React from 'react';
import { motion } from 'framer-motion';
import { useEstudosStore } from '../stores/useEstudosStore';
import { PlayCircleIcon } from './icons';

const QuickStartTimerButton: React.FC = () => {
  const { sessaoAtual, iniciarSessaoInteligente } = useEstudosStore();

  if (sessaoAtual) {
    return null; // Don't show if a session is already active
  }

  return (
    <motion.button
      onClick={iniciarSessaoInteligente}
      className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg shadow-primary/40 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background focus:ring-primary"
      aria-label="Iniciar Cronômetro Rápido"
      title="Iniciar Cronômetro Rápido"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
    >
      <PlayCircleIcon className="w-7 h-7" />
    </motion.button>
  );
};

export default QuickStartTimerButton;
