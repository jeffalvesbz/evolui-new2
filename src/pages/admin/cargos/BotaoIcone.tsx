import React from 'react';
import type { IconProps } from '../../../../components/icons';

const BotaoIcone: React.FC<{
  icon: React.FC<IconProps>;
  label: string;
  perigo?: boolean;
  disabled?: boolean;
  onClick: () => void;
}> = ({ icon: Icone, label, perigo, disabled, onClick }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    disabled={disabled}
    onClick={onClick}
    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30 ${
      perigo ? 'hover:text-destructive' : 'hover:text-foreground'
    }`}
  >
    <Icone className="h-[18px] w-[18px]" />
  </button>
);

export default BotaoIcone;
