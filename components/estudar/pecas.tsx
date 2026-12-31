import React from 'react';
import { cn } from '../../lib/utils';
import { MODALIDADE_LABEL, type ModalidadeMeta } from '../../utils/metasDiarias';
import { tipoDa } from '../../utils/resumos';
import { Badge } from '../shadcn/badge';
import { Card } from '../shadcn/card';

export const corDoTipo = (modalidade: ModalidadeMeta) =>
  ({
    teoria: { texto: 'text-teoria', borda: 'border-l-teoria' },
    questoes: { texto: 'text-questoes', borda: 'border-l-questoes' },
    revisao: { texto: 'text-revisao', borda: 'border-l-revisao' },
  })[tipoDa(modalidade)];

export const Etiqueta: React.FC<{ modalidade: ModalidadeMeta; className?: string }> = ({ modalidade, className }) => (
  <Badge variant={tipoDa(modalidade)} className={className}>{MODALIDADE_LABEL[modalidade]}</Badge>
);

/** Título da tela, com os botões à direita no computador e embaixo no celular. */
export const TopoDaTela: React.FC<{ titulo: string; texto?: React.ReactNode; children?: React.ReactNode }> = ({ titulo, texto, children }) => (
  <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
    <div className="min-w-0">
      <h1 className="text-[clamp(2rem,4vw,2.75rem)] font-extrabold leading-[1.08] tracking-[-0.03em]">{titulo}</h1>
      {texto && <div className="mt-1.5 max-w-prose text-lg text-muted-foreground">{texto}</div>}
    </div>
    {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
  </header>
);

export interface Numero {
  valor: string;
  texto: string;
  alerta?: boolean;
}

export const Numeros: React.FC<{ itens: Numero[]; className?: string }> = ({ itens, className }) => (
  <dl className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4', className)}>
    {itens.map(({ valor, texto, alerta }) => (
      <Card as="div" key={texto} className={cn('flex flex-col-reverse justify-end border-t-4 px-4 py-3.5 sm:px-5 sm:py-4', alerta ? 'border-t-destructive' : 'border-t-primary')}>
        <dt className="mt-1 text-base leading-snug text-muted-foreground">{texto}</dt>
        <dd className={cn('text-[30px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[34px]', alerta && 'text-destructive')}>{valor}</dd>
      </Card>
    ))}
  </dl>
);
