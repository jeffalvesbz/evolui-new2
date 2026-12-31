import React, { useState, useEffect } from 'react';

import { Command } from 'cmdk';

import { motion, AnimatePresence } from 'framer-motion';

import {

  CheckIcon,
  LayoutGridIcon,

  ClipboardListIcon,

  RepeatIcon,

  LandmarkIcon,

  BarChart3Icon,

  LayersIcon,

  BookCopyIcon,

  HistoryIcon,

  FileTextIcon,

  ClockIcon,

  PlusIcon,

  CalendarClockIcon,

  PencilRulerIcon,

  TrophyIcon,

  SearchIcon,
  SlidersIcon,
  BookOpenIcon,
  EditIcon,
  LinkIcon,
  TimerIcon,

} from './icons';

import { useNavigation } from '../hooks/useNavigation';



interface CommandPaletteProps {

  open: boolean;

  onOpenChange: (open: boolean) => void;

}



interface CommandItem {

  id: string;

  label: string;

  icon: React.ReactNode;

  category: string;

  description?: string;

}



const commandItems: CommandItem[] = [

  // Planejamento

  { id: 'dashboard', label: 'Início', icon: <LayoutGridIcon />, category: 'Planejamento', description: 'O que fazer hoje e seus números' },

  { id: 'atividades', label: 'Atividades de hoje', icon: <CheckIcon />, category: 'Planejamento', description: 'A lista do dia, com cronômetro' },

  { id: 'planejamento', label: 'Minha semana', icon: <ClipboardListIcon />, category: 'Planejamento', description: 'O plano dia a dia' },

  { id: 'ciclos', label: 'Ciclo de matérias', icon: <RepeatIcon />, category: 'Planejamento', description: 'A ordem em que as matérias se repetem' },

  { id: 'edital', label: 'Edital', icon: <LandmarkIcon />, category: 'Planejamento', description: 'Matérias e assuntos da prova' },

  { id: 'materias', label: 'Matérias', icon: <BookOpenIcon />, category: 'Planejamento', description: 'O que entra no plano e em quais etapas' },

  { id: 'horarios', label: 'Horários', icon: <TimerIcon />, category: 'Planejamento', description: 'Quanto tempo você tem em cada dia' },

  { id: 'ajustar', label: 'Ajustar plano', icon: <SlidersIcon />, category: 'Planejamento', description: 'Atrasos, pausa, data da prova e recomeço' },



  // Estudo

  { id: 'flashcards', label: 'Flashcards', icon: <LayersIcon />, category: 'Estudo', description: 'Estudar com flashcards' },

  { id: 'revisoes', label: 'Revisões', icon: <CalendarClockIcon />, category: 'Estudo', description: 'Revisões agendadas' },

  { id: 'simulados', label: 'Simulados', icon: <FileTextIcon />, category: 'Estudo', description: 'Notas e evolução' },

  { id: 'lancar', label: 'Lançar questões', icon: <PlusIcon />, category: 'Estudo', description: 'Registrar questões feitas' },

  { id: 'erros', label: 'Caderno de erros', icon: <BookCopyIcon />, category: 'Estudo', description: 'Revisar erros cometidos' },



  // Apoio

  { id: 'materiais', label: 'Materiais', icon: <LinkIcon />, category: 'Apoio', description: 'Links e cadernos do mentor' },

  { id: 'anotacoes', label: 'Anotações', icon: <EditIcon />, category: 'Apoio', description: 'Um caderno para cada matéria' },

  // Análise

  { id: 'estatisticas', label: 'Progresso do plano', icon: <BarChart3Icon />, category: 'Análise', description: 'O que falta em cada matéria' },

  { id: 'analise', label: 'Análise de questões', icon: <BarChart3Icon />, category: 'Análise', description: 'Onde você acerta e erra' },

  { id: 'horas', label: 'Horas de estudo', icon: <ClockIcon />, category: 'Análise', description: 'Tempo por dia, matéria e tipo' },

  { id: 'historico', label: 'Histórico', icon: <HistoryIcon />, category: 'Análise', description: 'Histórico de sessões' },



];



const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onOpenChange }) => {

  const { setActiveView } = useNavigation();

  const [search, setSearch] = useState('');



  // Fechar com ESC

  useEffect(() => {

    const handleKeyDown = (e: KeyboardEvent) => {

      if (e.key === 'Escape' && open) {

        onOpenChange(false);

      }

    };



    if (open) {

      document.addEventListener('keydown', handleKeyDown);

      document.body.style.overflow = 'hidden';

    } else {

      document.body.style.overflow = '';

    }



    return () => {

      document.removeEventListener('keydown', handleKeyDown);

      document.body.style.overflow = '';

    };

  }, [open, onOpenChange]);



  // Filtrar itens baseado na busca

  const filteredItems = commandItems.filter(item =>

    item.label.toLowerCase().includes(search.toLowerCase()) ||

    item.description?.toLowerCase().includes(search.toLowerCase()) ||

    item.category.toLowerCase().includes(search.toLowerCase())

  );



  // Agrupar por categoria

  const groupedItems = filteredItems.reduce((acc, item) => {

    if (!acc[item.category]) {

      acc[item.category] = [];

    }

    acc[item.category].push(item);

    return acc;

  }, {} as Record<string, CommandItem[]>);



  const handleSelect = (item: CommandItem) => {

    setActiveView(item.id);

    onOpenChange(false);

    setSearch('');

  };



  return (

    <AnimatePresence>

      {open && (

        <>

          <motion.div

            initial={{ opacity: 0 }}

            animate={{ opacity: 1 }}

            exit={{ opacity: 0 }}

            onClick={() => onOpenChange(false)}

            className="fixed inset-0 bg-[#06140f]/60 z-50"

          />

          <motion.div

            initial={{ opacity: 0, scale: 0.95, y: -20 }}

            animate={{ opacity: 1, scale: 1, y: 0 }}

            exit={{ opacity: 0, scale: 0.95, y: -20 }}

            className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-2xl z-50"

          >

            <Command className="bg-card border border-border rounded-lg shadow-2xl overflow-hidden">

              <div className="flex items-center gap-2 px-4 py-3 border-b border-border">

                <SearchIcon className="w-5 h-5 text-muted-foreground" />

                <Command.Input

                  placeholder="Digite para buscar páginas..."

                  value={search}

                  onValueChange={setSearch}

                  className="flex-1 bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground"

                  autoFocus

                />

                <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-muted-foreground bg-muted/50 rounded border border-border">

                  ESC

                </kbd>

              </div>



              <Command.List className="max-h-[400px] overflow-y-auto p-2">

                {filteredItems.length === 0 ? (

                  <Command.Empty className="py-8 text-center text-muted-foreground">

                    Nenhum resultado encontrado.

                  </Command.Empty>

                ) : (

                  Object.entries(groupedItems).map(([category, items]) => (

                    <div key={category}>

                      <Command.Group heading={category} className="px-2 py-1.5 text-xs font-semibold text-muted-foreground ">

                        {items.map((item) => (

                          <Command.Item

                            key={item.id}

                            value={`${item.label} ${item.description || ''} ${category}`}

                            onSelect={() => handleSelect(item)}

                            className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer hover:bg-primary/10 aria-selected:bg-primary/20 aria-selected:text-foreground"

                          >

                            <div className="w-5 h-5 text-muted-foreground aria-selected:text-primary">

                              {item.icon}

                            </div>

                            <div className="flex-1">

                              <div className="font-medium text-sm">{item.label}</div>

                              {item.description && (

                                <div className="text-xs text-muted-foreground">{item.description}</div>

                              )}

                            </div>

                          </Command.Item>

                        ))}

                      </Command.Group>

                    </div>

                  ))

                )}

              </Command.List>



              <div className="px-4 py-2 border-t border-border text-xs text-muted-foreground flex items-center justify-between">

                <span>Use ↑↓ para navegar, Enter para selecionar</span>

                <span>{filteredItems.length} resultado{filteredItems.length !== 1 ? 's' : ''}</span>

              </div>

            </Command>

          </motion.div>

        </>

      )}

    </AnimatePresence>

  );

};



export default CommandPalette;



