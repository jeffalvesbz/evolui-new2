import { useEffect, useRef } from 'react';

/** Ctrl ou Cmd + K abre a busca; Esc fecha o que estiver aberto. */
export const useKeyboardShortcuts = (acoes: { onBuscar: () => void; onFechar: () => void }) => {
  const atuais = useRef(acoes);
  atuais.current = acoes;
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') atuais.current.onFechar();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        atuais.current.onBuscar();
      }
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, []);
};
