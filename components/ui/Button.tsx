import React, { forwardRef } from 'react';

// Variantes de estilo do botão
const buttonVariants = {
    primary: 'bg-primary text-primary-foreground hover:bg-primary-dark',
    marca: 'bg-marca text-marca-foreground hover:brightness-95',
    secondary: 'bg-muted text-foreground hover:bg-border',
    danger: 'bg-destructive text-white dark:text-background dark:text-background hover:brightness-95',
    ghost: 'hover:bg-muted text-foreground',
    outline: 'border border-border bg-transparent hover:bg-muted text-foreground',
};

// Tamanhos do botão
const buttonSizes = {
    sm: 'h-9 px-3.5 text-sm gap-1.5 rounded-lg',
    md: 'h-11 px-5 text-[15px] gap-2 rounded-lg',
    lg: 'h-12 px-6 text-base gap-2 rounded-xl',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    /** Variante visual do botão */
    variant?: keyof typeof buttonVariants;
    /** Tamanho do botão */
    size?: keyof typeof buttonSizes;
    /** Mostra um spinner de loading */
    loading?: boolean;
    /** Ícone à esquerda do texto */
    leftIcon?: React.ReactNode;
    /** Ícone à direita do texto */
    rightIcon?: React.ReactNode;
    /** Se o botão deve ocupar toda a largura */
    fullWidth?: boolean;
}

/**
 * Componente Button padronizado com variantes, tamanhos e estados.
 * 
 * @example
 * // Botão primário padrão
 * <Button>Salvar</Button>
 * 
 * // Botão com loading
 * <Button loading>Salvando...</Button>
 * 
 * // Botão com ícone
 * <Button leftIcon={<PlusIcon />}>Adicionar</Button>
 * 
 * // Botão de perigo
 * <Button variant="danger">Excluir</Button>
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            className = '',
            variant = 'primary',
            size = 'md',
            loading = false,
            disabled,
            leftIcon,
            rightIcon,
            fullWidth = false,
            children,
            ...props
        },
        ref
    ) => {
        const isDisabled = disabled || loading;

        return (
            <button
                ref={ref}
                className={`
          inline-flex items-center justify-center font-semibold transition focus-visible:ring-offset-background active:translate-y-px
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
          disabled:pointer-events-none disabled:opacity-50
          ${buttonVariants[variant]}
          ${buttonSizes[size]}
          ${fullWidth ? 'w-full' : ''}
          ${className}
        `.trim().replace(/\s+/g, ' ')}
                disabled={isDisabled}
                {...props}
            >
                {loading ? (
                    <>
                        <LoadingSpinner className={size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'} />
                        {children}
                    </>
                ) : (
                    <>
                        {leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
                        {children}
                        {rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
                    </>
                )}
            </button>
        );
    }
);

Button.displayName = 'Button';

// Spinner de loading interno
const LoadingSpinner: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
    <svg
        className={`animate-spin ${className}`}
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
    >
        <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
        />
        <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
    </svg>
);

export { Button };
export default Button;
