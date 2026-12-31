import React from 'react';
import { useEditalStore } from '../stores/useEditalStore';
import { ChevronDownIcon } from './icons';

const EditalSelector: React.FC<{ className?: string }> = ({ className }) => {
  const { editais, editalAtivo, setEditalAtivo } = useEditalStore();

  const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    const selectedEdital = editais.find(ed => ed.id === selectedId) || null;
    setEditalAtivo(selectedEdital);
  };

  if (editais.length === 0) return null;

  return (
    <div data-tutorial="edital-selector" className={`relative min-w-0 ${className || ''}`}>
      <select
        value={editalAtivo?.id || ''}
        aria-label="Edital ativo"
        onChange={handleSelect}
        className="h-11 w-full max-w-[60vw] lg:w-auto [field-sizing:content] cursor-pointer appearance-none truncate rounded-lg bg-transparent pl-2 pr-8 text-base font-bold transition-colors sm:max-w-72 lg:-ml-2"
      >
        {editais.map(edital => (
          <option key={edital.id} value={edital.id}>
            {edital.nome}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
    </div>
  );
};

export default EditalSelector;