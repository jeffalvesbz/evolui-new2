import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva('inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[15px] font-semibold', {
  variants: {
    variant: {
      teoria: 'bg-teoria-fundo text-teoria',
      questoes: 'bg-questoes-fundo text-questoes',
      revisao: 'bg-revisao-fundo text-revisao',
    },
  },
  defaultVariants: { variant: 'teoria' },
});

const Badge: React.FC<React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>> = ({ className, variant, ...props }) => (
  <span className={cn(badgeVariants({ variant }), className)} {...props} />
);

export { Badge, badgeVariants };
