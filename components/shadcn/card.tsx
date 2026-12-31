import * as React from 'react';
import { cn } from '../../lib/utils';

const Card = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement> & { as?: 'section' | 'article' | 'li' | 'div' }>(
  ({ className, as = 'section', ...props }, ref) =>
    React.createElement(as, {
      ref,
      className: cn('min-w-0 rounded-[12px] border border-border bg-card text-card-foreground', className),
      ...props,
    })
);
Card.displayName = 'Card';

const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div className={cn('flex flex-col gap-1 p-6 pb-0', className)} {...props} />
);

const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({ className, ...props }) => (
  <h2 className={cn('text-[22px] font-bold leading-tight', className)} {...props} />
);

const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({ className, ...props }) => (
  <p className={cn('text-base text-muted-foreground', className)} {...props} />
);

const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div className={cn('p-6 pt-4', className)} {...props} />
);

export { Card, CardHeader, CardTitle, CardDescription, CardContent };
