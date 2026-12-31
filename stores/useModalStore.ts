import { create } from 'zustand';
import { CadernoErro, Flashcard } from '../types';

type EditalModalMode = 'list' | 'create';

interface ModalStore {
  isEditalModalOpen: boolean;
  editalModalInitialMode: EditalModalMode;
  openEditalModal: (mode?: EditalModalMode) => void;
  closeEditalModal: () => void;
  isDefaultEditalModalOpen: boolean;
  openDefaultEditalModal: () => void;
  closeDefaultEditalModal: () => void;
  isRegisterEditalModalOpen: boolean;
  openRegisterEditalModal: () => void;
  closeRegisterEditalModal: () => void;
  isConviteModalOpen: boolean;
  openConviteModal: () => void;
  closeConviteModal: () => void;

  isErroModalOpen: boolean;
  erroEmEdicao: CadernoErro | null;
  openErroModal: (erro?: CadernoErro | null) => void;
  closeErroModal: () => void;

  isCriarFlashcardModalOpen: boolean;
  flashcardToEdit: Flashcard | null;
  openCriarFlashcardModal: (options?: { flashcard?: Flashcard; mode?: 'manual' | 'ai' }) => void;
  closeCriarFlashcardModal: () => void;

  isAgendarRevisoesModalOpen: boolean;
  agendarRevisoesData: { disciplinaId: string; disciplinaNome: string; topicoId: string; topicoNome: string } | null;
  openAgendarRevisoesModal: (data: { disciplinaId: string; disciplinaNome: string; topicoId: string; topicoNome: string }) => void;
  closeAgendarRevisoesModal: () => void;

  closeAllModals: () => void;
}

export const useModalStore = create<ModalStore>((set) => ({
  isEditalModalOpen: false,
  editalModalInitialMode: 'list',
  openEditalModal: (mode = 'list') => set({ isEditalModalOpen: true, editalModalInitialMode: mode }),
  closeEditalModal: () => set({ isEditalModalOpen: false, editalModalInitialMode: 'list' }),
  isDefaultEditalModalOpen: false,
  openDefaultEditalModal: () => set({ isDefaultEditalModalOpen: true }),
  closeDefaultEditalModal: () => set({ isDefaultEditalModalOpen: false }),
  isRegisterEditalModalOpen: false,
  openRegisterEditalModal: () => set({ isRegisterEditalModalOpen: true }),
  closeRegisterEditalModal: () => set({ isRegisterEditalModalOpen: false }),
  isConviteModalOpen: false,
  openConviteModal: () => set({ isConviteModalOpen: true }),
  closeConviteModal: () => set({ isConviteModalOpen: false }),

  isErroModalOpen: false,
  erroEmEdicao: null,
  openErroModal: (erro = null) => set({ isErroModalOpen: true, erroEmEdicao: erro }),
  closeErroModal: () => set({ isErroModalOpen: false, erroEmEdicao: null }),

  isCriarFlashcardModalOpen: false,
  flashcardToEdit: null,
  openCriarFlashcardModal: (options = {}) => set({
    isCriarFlashcardModalOpen: true,
    flashcardToEdit: options.flashcard || null,
  }),
  closeCriarFlashcardModal: () => set({
    isCriarFlashcardModalOpen: false,
    flashcardToEdit: null,
  }),

  isAgendarRevisoesModalOpen: false,
  agendarRevisoesData: null,
  openAgendarRevisoesModal: (data) => set({ isAgendarRevisoesModalOpen: true, agendarRevisoesData: data }),
  closeAgendarRevisoesModal: () => set({ isAgendarRevisoesModalOpen: false, agendarRevisoesData: null }),

  closeAllModals: () => set({
    isEditalModalOpen: false,
    editalModalInitialMode: 'list',
    isDefaultEditalModalOpen: false,
    isRegisterEditalModalOpen: false,
    isConviteModalOpen: false,
    isErroModalOpen: false,
    erroEmEdicao: null,
    isCriarFlashcardModalOpen: false,
    flashcardToEdit: null,
    isAgendarRevisoesModalOpen: false,
    agendarRevisoesData: null,
  }),
}));