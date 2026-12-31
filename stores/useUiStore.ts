import { create } from 'zustand';

interface UiStore {
  isTimerMinimized: boolean;
  isSaveModalOpen: boolean;
  metaEmConclusaoId: string | null; // Meta do dia aberta no painel de conclusão
  isEstudoAvulsoOpen: boolean; // "Estudei outra coisa"
  toggleTimerMinimized: () => void;
  openSaveModal: () => void;
  closeSaveModal: () => void;
  openMetaModal: (metaId: string) => void;
  closeMetaModal: () => void;
  openEstudoAvulso: () => void;
  closeEstudoAvulso: () => void;
}

export const useUiStore = create<UiStore>((set) => ({
  isTimerMinimized: false,
  isSaveModalOpen: false,
  metaEmConclusaoId: null,
  isEstudoAvulsoOpen: false,
  toggleTimerMinimized: () => set(state => ({ isTimerMinimized: !state.isTimerMinimized })),
  openSaveModal: () => set({ isSaveModalOpen: true }),
  closeSaveModal: () => set({ isSaveModalOpen: false }),
  openMetaModal: (metaId) => set({ metaEmConclusaoId: metaId }),
  closeMetaModal: () => set({ metaEmConclusaoId: null }),
  openEstudoAvulso: () => set({ isEstudoAvulsoOpen: true }),
  closeEstudoAvulso: () => set({ isEstudoAvulsoOpen: false }),
}));
