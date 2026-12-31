import React from 'react';

/** O nome do app é a marca: sem símbolo. */
export const Marca: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`text-2xl font-extrabold tracking-[-0.02em] ${className}`}>eleva</span>
);

export default Marca;
