import * as React from 'react';
import { cn } from '../../lib/utils';

interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/** A área de toque é maior que o desenho. */
const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(({ checked, onCheckedChange, className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onCheckedChange(!checked)}
    className={cn('group inline-flex h-11 w-12 shrink-0 items-center disabled:cursor-not-allowed disabled:opacity-50', className)}
    {...props}
  >
    <span className={cn('flex h-6 w-11 items-center rounded-full px-[3px] transition-colors', checked ? 'bg-primary' : 'bg-muted-foreground/40 group-hover:bg-muted-foreground/60')}>
      <span className={cn('h-[18px] w-[18px] rounded-full bg-white transition-transform', checked && 'translate-x-5')} />
    </span>
  </button>
));
Switch.displayName = 'Switch';

export { Switch };
