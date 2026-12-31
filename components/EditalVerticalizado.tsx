import React, { useState, useMemo } from 'react';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { Disciplina, Topico } from '../types';
import {
    ChevronDownIcon,
    Trash2Icon,
    EditIcon,
    CheckIcon,
    UploadIcon,
    PlusCircleIcon,
} from './icons';
import { useModalStore } from '../stores/useModalStore';
import { toast } from './Sonner';
import { Button } from './ui/Button';
import { sortTopicosPorNumero } from '../utils/sortTopicos';

const TopicoItem: React.FC<{
    topico: Topico;
    disciplinaId: string;
}> = ({ topico, disciplinaId }) => {
    const { updateTopico, removeTopico, disciplinas } = useDisciplinasStore();
    const openConfirmarAgendarRevisoesModal = useModalStore((state) => state.openConfirmarAgendarRevisoesModal);
    const [isEditing, setIsEditing] = useState(false);
    const [editValue, setEditValue] = useState(topico.titulo);

    const handleToggleStatus = async () => {
        if (isEditing) return;
        const novoStatusConcluido = !topico.concluido;
        await updateTopico(disciplinaId, topico.id, { concluido: novoStatusConcluido });
        if (novoStatusConcluido) {
            const disciplina = disciplinas.find(d => d.id === disciplinaId);
            if (!disciplina) return;
            // Abre modal de confirmação
            openConfirmarAgendarRevisoesModal({
                disciplinaId: disciplina.id,
                disciplinaNome: disciplina.nome,
                topicoId: topico.id,
                topicoNome: topico.titulo,
            });
        }
    };

    const handleSaveEdit = async () => {
        if (editValue.trim() && editValue.trim() !== topico.titulo) {
            await updateTopico(disciplinaId, topico.id, { titulo: editValue.trim() });
            toast.success("Tópico atualizado.");
        }
        setIsEditing(false);
    };

    const handleDelete = () => {
        if (window.confirm(`Tem certeza que deseja remover o tópico "${topico.titulo}"?`)) {
            removeTopico(disciplinaId, topico.id)
                .catch(() => { }); // Error is already toasted in the store
        }
    };

    const botao = 'flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors';

    return (
        <li className="flex items-start gap-3 px-4 py-2.5 sm:px-6">
            <button
                type="button"
                role="checkbox"
                aria-checked={topico.concluido}
                aria-label={topico.titulo}
                onClick={handleToggleStatus}
                className={`mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${topico.concluido ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50 hover:border-primary'}`}
            >
                {topico.concluido && <CheckIcon className="h-4 w-4" weight="bold" />}
            </button>
            {isEditing ? (
                <input
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={handleSaveEdit}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit()}
                    autoFocus
                    aria-label="Nome do assunto"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-primary bg-input px-3"
                />
            ) : (
                <p className={`min-w-0 flex-1 break-words py-1.5 leading-snug ${topico.concluido ? 'text-muted-foreground line-through' : ''}`}>{topico.titulo}</p>
            )}
            <div className="flex shrink-0">
                <button type="button" onClick={() => setIsEditing(true)} className={`${botao} hover:bg-muted hover:text-foreground`} aria-label={`Editar ${topico.titulo}`} title="Editar"><EditIcon className="h-[18px] w-[18px]" /></button>
                <button type="button" onClick={handleDelete} className={`${botao} hover:bg-destructive/10 hover:text-destructive`} aria-label={`Excluir ${topico.titulo}`} title="Excluir"><Trash2Icon className="h-[18px] w-[18px]" /></button>
            </div>
        </li>
    );
};

const DisciplinaCard: React.FC<{
    disciplina: Disciplina;
    onEdit: () => void;
    onAddTopic: () => void;
    onAddTopicBatch: () => void;
    onDelete: () => void;
}> = ({ disciplina, onEdit, onAddTopic, onAddTopicBatch, onDelete }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const topicosOrdenados = useMemo(() => sortTopicosPorNumero(disciplina.topicos), [disciplina.topicos]);
    const concluidos = disciplina.topicos.filter(t => t.concluido).length;

    return (
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <h2>
                <button type="button" onClick={() => setIsExpanded(!isExpanded)} aria-expanded={isExpanded} className="flex w-full items-center gap-4 p-4 text-left font-sans sm:px-6 sm:py-5">
                    <span className="min-w-0 flex-1">
                        <span className="block break-words font-display text-lg font-semibold leading-snug">{disciplina.nome}</span>
                        <span className="mt-2.5 flex items-center gap-3 text-sm font-normal tracking-normal text-muted-foreground">
                            <span className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted">
                                <span className="block h-full rounded-full bg-primary transition-[width]" style={{ width: `${disciplina.progresso}%` }} />
                            </span>
                            <span className="shrink-0 tabular-nums">{concluidos} de {disciplina.topicos.length}</span>
                        </span>
                    </span>
                    <ChevronDownIcon className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                </button>
            </h2>
            {isExpanded && (
                <div className="border-t border-border">
                    <div className="flex flex-wrap gap-1 px-2 py-2 sm:px-4">
                        <Button size="sm" variant="ghost" leftIcon={<PlusCircleIcon className="h-[18px] w-[18px]" />} onClick={onAddTopic}>Assunto</Button>
                        <Button size="sm" variant="ghost" leftIcon={<UploadIcon className="h-[18px] w-[18px]" />} onClick={onAddTopicBatch}>Colar lista</Button>
                        <Button size="sm" variant="ghost" leftIcon={<EditIcon className="h-[18px] w-[18px]" />} onClick={onEdit}>Editar disciplina</Button>
                        <Button size="sm" variant="ghost" className="text-destructive" leftIcon={<Trash2Icon className="h-[18px] w-[18px]" />} onClick={() => window.confirm(`Excluir "${disciplina.nome}" e todos os assuntos dela?`) && onDelete()}>Excluir</Button>
                    </div>
                    {topicosOrdenados.length > 0 ? (
                        <ul className="divide-y divide-border border-t border-border">
                            {topicosOrdenados.map(topico => <TopicoItem key={topico.id} topico={topico} disciplinaId={disciplina.id} />)}
                        </ul>
                    ) : (
                        <p className="border-t border-border px-6 py-6 text-muted-foreground">Nenhum assunto ainda. Adicione um por um ou cole a lista do edital.</p>
                    )}
                </div>
            )}
        </section>
    );
};

interface EditalVerticalizadoProps {
    onEditDisciplina: (disciplina: Disciplina) => void;
    onAddTopic: (disciplinaId: string) => void;
    onAddTopicBatch: (disciplinaId: string) => void;
    onDeleteDisciplina: (id: string) => void;
}

const EditalVerticalizado: React.FC<EditalVerticalizadoProps> = ({ onEditDisciplina, onAddTopic, onAddTopicBatch, onDeleteDisciplina }) => {
    // Filtrar disciplinas que são apenas de decks
    const disciplinas = useDisciplinasStore((state) => state.disciplinas).filter(d => !d.is_deck_only);

    if (disciplinas.length === 0) {
        return (
            <div className="rounded-3xl bg-mata p-8 text-mata-foreground">
                <h2 className="mb-2 text-2xl font-semibold">Monte seu edital</h2>
                <p className="max-w-md text-mata-foreground/80">Adicione a primeira disciplina e os assuntos dela. O progresso, a trilha e as metas do dia partem daqui.</p>
            </div>
        )
    }

    return (
        <div className="space-y-3">
            {disciplinas.map(disciplina => (
                <DisciplinaCard
                    key={disciplina.id}
                    disciplina={disciplina}
                    onEdit={() => onEditDisciplina(disciplina)}
                    onAddTopic={() => onAddTopic(disciplina.id)}
                    onAddTopicBatch={() => onAddTopicBatch(disciplina.id)}
                    onDelete={() => onDeleteDisciplina(disciplina.id)}
                />
            ))}
        </div>
    );
};

export default EditalVerticalizado;