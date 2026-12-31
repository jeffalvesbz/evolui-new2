import React, { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useNavigation } from '../hooks/useNavigation';
import { useSecoes } from '../hooks/useSecoes';
import { SearchIcon } from './icons';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** O que a pessoa pode digitar além do nome da tela. */
const TAMBEM: Record<string, string> = {
  atividades: 'atividades hoje', planejamento: 'planejamento calendário', erros: 'errei refazer', analise: 'acertos desempenho', estatisticas: 'edital término',
  edital: 'edital assuntos disciplinas', horarios: 'horários horas ciclo ordem ajustar pausar recomeçar limite', historico: 'sessões estudos', materiais: 'links aulas cadernos',
};

/** Vai direto a qualquer tela. A lista é a mesma do menu. */
const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onOpenChange }) => {
  const { setActiveView } = useNavigation();
  const { secoes } = useSecoes();
  const [busca, setBusca] = useState('');

  useEffect(() => {
    if (!open) return;
    setBusca('');
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && onOpenChange(false);
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [open, onOpenChange]);

  if (!open) return null;
  const telas = [...secoes.flatMap(s => s.abas.map(a => ({ ...a, secao: s.label }))), { id: 'configuracoes', label: 'Configurações', secao: 'Conta' }];
  return (
    <div role="dialog" aria-modal="true" aria-label="Buscar telas" className="fixed inset-0 z-50 bg-[#06140f]/60 px-4 pt-[12vh]" onClick={() => onOpenChange(false)}>
      <Command className="mx-auto max-w-xl overflow-hidden rounded-[12px] border border-border bg-card text-[17px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-border px-5">
          <SearchIcon className="h-5 w-5 shrink-0 text-muted-foreground" />
          <Command.Input autoFocus value={busca} onValueChange={setBusca} placeholder="Para onde você quer ir?" className="h-14 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
        </div>
        <Command.List className="max-h-[52vh] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-6 text-muted-foreground">Nenhuma tela com esse nome.</Command.Empty>
          {telas.map(t => (
            <Command.Item key={t.id} value={`${t.label} ${t.secao}`} keywords={TAMBEM[t.id]?.split(' ')} onSelect={() => { setActiveView(t.id); onOpenChange(false); }}
              className="flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-lg px-3 aria-selected:bg-muted">
              <span className="font-semibold">{t.label}</span>{t.secao !== t.label && <span className="text-base text-muted-foreground">{t.secao}</span>}
            </Command.Item>
          ))}
        </Command.List>
      </Command>
    </div>
  );
};

export default CommandPalette;
