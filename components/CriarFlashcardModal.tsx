import React, { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useModalStore } from '../stores/useModalStore';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { useFlashcardsStore } from '../stores/useFlashcardStore';
import { toast } from './Sonner';
import { Modal } from './ui/BaseModal';
import { ChevronDownIcon, LayersIcon, SaveIcon } from './icons';

interface FormData {
  disciplinaId: string;
  topicoId: string;
  pergunta: string;
  resposta: string;
}

const CriarFlashcardModal: React.FC = () => {
  const { isCriarFlashcardModalOpen, closeCriarFlashcardModal, flashcardToEdit } = useModalStore();
  const { disciplinas } = useDisciplinasStore();
  const { addFlashcard, updateFlashcard } = useFlashcardsStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addAnother, setAddAnother] = useState(true);
  const { register, handleSubmit, watch, reset, setValue, formState: { errors } } = useForm<FormData>();
  const selectedDisciplinaId = watch('disciplinaId');

  const isEditMode = !!flashcardToEdit;

  const topicosFiltrados = useMemo(() => {
    if (!selectedDisciplinaId) return [];
    const disciplina = disciplinas.find(d => d.id === selectedDisciplinaId);
    return disciplina?.topicos || [];
  }, [selectedDisciplinaId, disciplinas]);

  useEffect(() => {
    if (isCriarFlashcardModalOpen) {
      if (isEditMode) {
        const disciplina = disciplinas.find(d => d.topicos.some(t => t.id === flashcardToEdit.topico_id));
        reset({
          disciplinaId: disciplina?.id || '',
          topicoId: flashcardToEdit.topico_id,
          pergunta: flashcardToEdit.pergunta,
          resposta: flashcardToEdit.resposta,
        });
      } else {
        if (!addAnother || !watch('disciplinaId')) {
          reset({ disciplinaId: '', topicoId: '', pergunta: '', resposta: '' });
        } else {
          reset({ pergunta: '', resposta: '' }); // Keep disciplina and topic
        }
      }
    }
  }, [isCriarFlashcardModalOpen, isEditMode, flashcardToEdit, reset, disciplinas, addAnother, watch]);

  // Limpa o tópico se a disciplina mudar
  useEffect(() => {
    if (!isEditMode) {
      setValue('topicoId', '');
    }
  }, [selectedDisciplinaId, setValue, isEditMode]);

  // As opções de assunto só existem depois que a matéria é escolhida
  useEffect(() => {
    if (flashcardToEdit && topicosFiltrados.length) setValue('topicoId', flashcardToEdit.topico_id);
  }, [flashcardToEdit, topicosFiltrados, setValue]);

  const onSubmit = async (data: FormData) => {
    // Na edição a matéria e o assunto não mudam
    if (!isEditMode && (!data.topicoId || data.topicoId.trim() === '')) {
      toast.error('Por favor, selecione um tópico antes de salvar o flashcard.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditMode) {
        await updateFlashcard(flashcardToEdit.id, {
          pergunta: data.pergunta,
          resposta: data.resposta,
        });
        toast.success('Flashcard atualizado com sucesso!');
        closeCriarFlashcardModal();
      } else {
        await addFlashcard({
          pergunta: data.pergunta,
          resposta: data.resposta,
          topico_id: data.topicoId,
        }, data.topicoId);
        toast.success('Flashcard criado com sucesso!');
        if (addAnother) {
          reset({ ...data, pergunta: '', resposta: '' });
        } else {
          closeCriarFlashcardModal();
        }
      }
    } catch (error: any) {
      console.error('[CriarFlashcardModal] Erro:', error);
      toast.error(`Não foi possível ${isEditMode ? 'atualizar' : 'criar'} o flashcard.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isCriarFlashcardModalOpen}
      onClose={closeCriarFlashcardModal}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col max-h-[95vh]">
        <Modal.Header onClose={closeCriarFlashcardModal} className="flex-shrink-0">
          <div className="flex items-center gap-2">
            <LayersIcon className="w-6 h-6 text-primary" />
            <h2 className="text-lg font-bold">{isEditMode ? 'Editar Flashcard' : 'Criar Flashcard'}</h2>
          </div>
        </Modal.Header>

        <Modal.Body className="space-y-4 overflow-x-hidden">
              <style>{`
                /* Limitar altura do dropdown de select para evitar que ultrapasse a tela */
                select {
                  max-height: 40px;
                }
                /* Garantir que o dropdown respeite os limites do modal */
                form select:focus {
                  position: relative;
                  z-index: 1;
                }
                /* Truncar opções do select dentro do dropdown */
                select option {
                  max-width: 100%;
                  overflow: hidden;
                  text-overflow: ellipsis;
                  white-space: nowrap;
                  padding: 8px 12px;
                }
              `}</style>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground mb-1 block">Disciplina *</label>
                  <select {...register('disciplinaId', { required: !isEditMode })} disabled={isEditMode} className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground disabled:opacity-50 disabled:cursor-not-allowed">
                    <option value="">Selecione...</option>
                    {disciplinas.map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground mb-1 block">Tópico *</label>
                  <div className="relative group w-full overflow-hidden">
                    <select
                      {...register('topicoId', { required: !isEditMode })}
                      disabled={isEditMode}
                      className="w-full bg-input border border-border rounded-md px-3 py-2 pr-8 text-sm text-foreground disabled:opacity-50 disabled:cursor-not-allowed appearance-none truncate"
                      style={{
                        textOverflow: 'ellipsis',
                        overflow: 'hidden',
                        whiteSpace: 'nowrap',
                        maxWidth: '100%',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}
                    >
                      <option value="">Selecione...</option>
                      {topicosFiltrados.map(t => (
                        <option key={t.id} value={t.id} title={t.titulo}>
                          {t.titulo.length > 80 ? `${t.titulo.substring(0, 80)}...` : t.titulo}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      <ChevronDownIcon className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1 block">Pergunta *</label>
                <textarea {...register('pergunta', { required: true })} rows={3} className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground" />
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1 block">Resposta *</label>
                <textarea {...register('resposta', { required: true })} rows={4} className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground" />
              </div>
        </Modal.Body>

          <Modal.Footer className="justify-between">
            {!isEditMode ? (
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={addAnother} onChange={e => setAddAnother(e.target.checked)} className="w-4 h-4 rounded text-primary bg-background border-muted-foreground focus:ring-primary" />
                Adicionar outro
              </label>
            ) : <div />}
            <div className="flex gap-2">
              <button type="button" onClick={closeCriarFlashcardModal} className="h-10 px-4 rounded-lg border border-border text-sm font-medium text-muted-foreground hover:bg-muted">Cancelar</button>
              <button type="submit" disabled={isSubmitting} className="h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2 disabled:opacity-50">
                <SaveIcon className="w-4 h-4" /> {isSubmitting ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </Modal.Footer>
      </form>
    </Modal>
  );
};

export default CriarFlashcardModal;