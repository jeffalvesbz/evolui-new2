import React from 'react';

// Variantes de cor do badge
const badgeVariants = {
    default: 'bg-muted text-muted-foreground border-transparent',
    primary: 'bg-primary/10 text-primary border-transparent',
    secondary: 'bg-secondary/10 text-secondary border-transparent',
    success: 'bg-success/10 text-success border-transparent',
    warning: 'bg-accent text-accent-foreground border-transparent',
    danger: 'bg-destructive/10 text-destructive border-transparent',
    info: 'bg-secondary/10 text-secondary border-transparent',
    premium: 'bg-accent text-accent-foreground border-transparent',
    pro: 'bg-accent text-accent-foreground border-transparent',
};

// Tamanhos do badge
const badgeSizes = {
    xs: 'text-xs px-2 py-0.5 gap-1',
    sm: 'text-xs px-2 py-0.5 gap-1',
    md: 'text-sm px-2.5 py-1 gap-1.5',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    /** Variante de cor */
    variant?: keyof typeof badgeVariants;
    /** Tamanho */
    size?: keyof typeof badgeSizes;
    /** Ícone à esquerda */
    icon?: React.ReactNode;
    /** Se deve ter borda */
    bordered?: boolean;
    /** Se deve ser pill (mais arredondado) */
    pill?: boolean;
}

/**
 * Componente Badge para exibir status, categorias, tags, etc.
 * 
 * @example
 * // Badge simples
 * <Badge>Novo</Badge>
 * 
 * // Badge de sucesso
 * <Badge variant="success">Concluído</Badge>
 * 
 * // Badge PRO
 * <Badge variant="pro" icon={<SparklesIcon />}>PRO</Badge>
 * 
 * // Badge de perigo com borda
 * <Badge variant="danger" bordered>Atrasado</Badge>
 */
const Badge: React.FC<BadgeProps> = ({
    className = '',
    variant = 'default',
    size = 'sm',
    icon,
    bordered = true,
    pill = true,
    children,
    ...props
}) => {
    return (
        <span
            className={`
        inline-flex items-center font-medium whitespace-nowrap
        ${bordered ? 'border' : ''}
        ${pill ? 'rounded-md' : 'rounded'}
        ${badgeVariants[variant]}
        ${badgeSizes[size]}
        ${className}
      `.trim().replace(/\s+/g, ' ')}
            {...props}
        >
            {icon && <span className="flex-shrink-0">{icon}</span>}
            {children}
        </span>
    );
};

Badge.displayName = 'Badge';

export { Badge };
export default Badge;
