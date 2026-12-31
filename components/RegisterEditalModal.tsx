import React from 'react';
import { useModalStore } from '../stores/useModalStore';
import { Modal } from './ui/BaseModal';
import { ArrowRightIcon, BookCopyIcon, PlusIcon } from './icons';

const RegisterEditalModal: React.FC = () => {
    const {
        isRegisterEditalModalOpen,
        closeRegisterEditalModal,
        openDefaultEditalModal,
        openEditalModal,
        openConviteModal,
    } = useModalStore();

    const handleUseDefault = () => {
        closeRegisterEditalModal();
        openDefaultEditalModal();
    };

    const handleManualRegistration = () => {
        closeRegisterEditalModal();
        openEditalModal('create');
    };

    const handleConvite = () => {
        closeRegisterEditalModal();
        openConviteModal();
    };

    return (
        <Modal
            isOpen={isRegisterEditalModalOpen}
            onClose={closeRegisterEditalModal}
            size="3xl"
        >
            <Modal.Header onClose={closeRegisterEditalModal}>
                <div>
                    <h2 className="text-2xl font-bold mt-1">Novo edital</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                        Escolha como começar.
                    </p>
                </div>
            </Modal.Header>

            <Modal.Body>
                <div className="grid gap-4 md:grid-cols-2">
                    <button
                        onClick={handleUseDefault}
                        className="text-left bg-muted/80 border border-border rounded-2xl p-6 hover:border-primary/60 hover:bg-muted/90 transition flex flex-col gap-4"
                    >
                        <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
                            <BookCopyIcon className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                            <p className="text-lg font-semibold">Usar edital padrão</p>
                            <p className="text-sm text-muted-foreground">
                                Clone um edital pronto com disciplinas e cargas validadas por especialistas.
                            </p>
                        </div>
                        <span className="text-sm font-semibold text-primary mt-auto">Ver lista de editais</span>
                    </button>

                    <button
                        onClick={handleManualRegistration}
                        className="text-left bg-muted/70 border border-dashed border-border rounded-2xl p-6 hover:border-primary/60 hover:bg-muted/85 transition flex flex-col gap-4"
                    >
                        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                            <PlusIcon className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                            <p className="text-lg font-semibold">Cadastrar manualmente</p>
                            <p className="text-sm text-muted-foreground">
                                Defina nome, banca, órgãos e cronograma para montar um edital personalizado.
                            </p>
                        </div>
                        <span className="text-sm font-semibold text-primary mt-auto">Abrir formulário</span>
                    </button>

                </div>
                <button
                    type="button"
                    onClick={handleConvite}
                    className="mt-4 flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-border p-5 text-left transition-colors hover:border-primary"
                >
                    <span>
                        <span className="block text-lg font-semibold">Entrar com código do mentor</span>
                        <span className="block text-sm text-muted-foreground">Receba uma cópia do plano que seu mentor montou.</span>
                    </span>
                    <ArrowRightIcon className="h-5 w-5 text-muted-foreground" />
                </button>
            </Modal.Body>
        </Modal>
    );
};

export default RegisterEditalModal;
