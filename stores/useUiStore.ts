import { create } from 'zustand';

interface UiStore {
  isTimerMinimized: boolean;
  isSaveModalOpen: boolean;
  metaEmConclusaoId: string | null; // Meta do dia aberta no painel de conclusão
  toggleTimerMinimized: () => void;
  openSaveModal: () => void;
  closeSaveModal: () => void;
  openMetaModal: (metaId: string) => void;
  closeMetaModal: () => void;
}

export const useUiStore = create<UiStore>((set) => ({
  isTimerMinimized: false,
  isSaveModalOpen: false,
  metaEmConclusaoId: null,
  toggleTimerMinimized: () => set(state => ({ isTimerMinimized: !state.isTimerMinimized })),
  openSaveModal: () => set({ isSaveModalOpen: true }),
  closeSaveModal: () => set({ isSaveModalOpen: false }),
  openMetaModal: (metaId) => set({ metaEmConclusaoId: metaId }),
  closeMetaModal: () => set({ metaEmConclusaoId: null }),
}));
