import React from 'react';

/** Símbolo do Eleva: três linhas de texto, a do meio grifada. */
export const Marca: React.FC<{ className?: string; comNome?: boolean }> = ({ className = '', comNome = true }) => (
  <span className={`inline-flex items-center gap-2.5 ${className}`}>
    <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" aria-hidden>
      <path d="M3 13.5h22" stroke="var(--color-marca)" strokeWidth="9" strokeLinecap="round" />
      <path d="M5 4.5h9M5 13.5h17M5 22.5h13" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
    {comNome && <span className="font-display text-xl font-bold tracking-tight">Eleva</span>}
  </span>
);

export default Marca;
