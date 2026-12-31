import * as React from 'react';
import * as ProgressPrimitive from '@radix-ui/react-progress';
import { cn } from '../../lib/utils';

interface ProgressProps extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> {
  indicatorClassName?: string;
}

const Progress: React.FC<ProgressProps> = ({ className, indicatorClassName, value, ...props }) => (
  <ProgressPrimitive.Root value={value} className={cn('relative h-2.5 w-full overflow-hidden rounded-full bg-border', className)} {...props}>
    <ProgressPrimitive.Indicator
      className={cn('h-full rounded-full bg-primary transition-[width]', indicatorClassName)}
      style={{ width: `${value || 0}%` }}
    />
  </ProgressPrimitive.Root>
);

export { Progress };
