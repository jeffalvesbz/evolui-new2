import React from 'react';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';

interface ModalSimplesProps {
  titulo: string;
  onClose: () => void;
  onEnviar?: () => void | Promise<void>;
  /** Qualquer campo mudou: hora de apagar o aviso de erro. */
  onMudar?: () => void;
  enviar?: string;
  perigo?: boolean;
  desativado?: boolean;
  ocupado?: boolean;
  /** Ação à esquerda, como excluir. */
  extra?: React.ReactNode;
  children: React.ReactNode;
}

/** Título, conteúdo e um botão: o formato das janelas da tela Plano. */
const ModalSimples: React.FC<ModalSimplesProps> = ({ titulo, onClose, onEnviar, onMudar, enviar, perigo, desativado, ocupado, extra, children }) => (
  <form
    noValidate
    onChange={onMudar}
    className="flex min-h-0 flex-1 flex-col"
    onSubmit={e => {
      e.preventDefault();
      if (!desativado && !ocupado) onEnviar?.();
    }}
  >
    <Modal.Header onClose={onClose}><h2 className="break-words text-2xl font-bold">{titulo}</h2></Modal.Header>
    <Modal.Body className="space-y-4 text-[17px]">{children}</Modal.Body>
    <Modal.Footer>
      {extra && <div className="mr-auto">{extra}</div>}
      <Button type="button" variant="ghost" onClick={onClose}>{enviar ? 'Cancelar' : 'Fechar'}</Button>
      {enviar && <Button type="submit" variant={perigo ? 'danger' : 'primary'} disabled={desativado} loading={ocupado}>{enviar}</Button>}
    </Modal.Footer>
  </form>
);

/** Pede o segundo toque antes de uma ação que não tem volta. */
export const BotaoConfirmar: React.FC<{ texto: string; confirmar: string; onConfirmar: () => void; disabled?: boolean; neutro?: boolean }> = ({ texto, confirmar, onConfirmar, disabled, neutro }) => {
  const [armado, setArmado] = React.useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      className={neutro ? 'link min-h-11 text-left' : 'min-h-11 text-left font-semibold text-destructive underline-offset-4 hover:underline disabled:opacity-50'}
      onClick={() => (armado ? onConfirmar() : setArmado(true))}
      onBlur={() => setArmado(false)}
    >
      {armado ? confirmar : texto}
    </button>
  );
};

export default ModalSimples;
