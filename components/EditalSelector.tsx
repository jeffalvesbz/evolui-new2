import React from 'react';
import { useEditalStore } from '../stores/useEditalStore';
import { useModalStore } from '../stores/useModalStore';
import { ChevronDownIcon, PlusIcon } from './icons';

const EditalSelector: React.FC<{ className?: string }> = ({ className }) => {
  const { editais, editalAtivo, setEditalAtivo } = useEditalStore();
  const { openEditalModal } = useModalStore();

  const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    const selectedEdital = editais.find(ed => ed.id === selectedId) || null;
    setEditalAtivo(selectedEdital);
  };

  const handleCreateFirst = () => {
    openEditalModal();
    // O modal será aberto e o usuário pode clicar em "Novo Edital"
  };

  // Se não há editais, mostrar botão ao invés de select
  if (editais.length === 0) {
    return (
      <button
        onClick={handleCreateFirst}
        className={`w-full flex items-center justify-center gap-2 h-10 rounded-lg bg-primary/10 px-3 text-sm font-semibold text-primary hover:bg-primary/20  transition-colors ${className || ''}`}
        data-tutorial="edital-selector"
      >
        <PlusIcon className="w-4 h-4" />
        <span className="truncate">Criar primeiro edital</span>
      </button>
    );
  }

  return (
    <div data-tutorial="edital-selector" className={`relative ${className || ''}`}>
      <select
        value={editalAtivo?.id || ''}
        aria-label="Edital ativo"
        onChange={handleSelect}
        className="w-full appearance-none h-10 truncate rounded-lg border border-border bg-card pl-3 pr-8 text-[15px] font-medium text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40"
      >
        {editais.map(edital => (
          <option key={edital.id} value={edital.id}>
            {edital.nome}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
    </div>
  );
};

export default EditalSelector;