import React from 'react';
import { cn } from '../../lib/utils';
import { addDaysISO } from '../../utils/dateUtils';
import { MODALIDADE_LABEL, type ModalidadeMeta } from '../../utils/metasDiarias';
import { formatarMinutos } from '../../utils/planoCargo';
import { tipoDa } from '../../utils/resumos';
import { porExtenso } from '../plano/datas';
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

/** Botões em que só um fica ligado: período, ordem ou filtro. */
export const Escolha = <T extends string>({ rotulo, opcoes, valor, onChange, className }: {
  rotulo: string; opcoes: readonly (readonly [T, string])[]; valor: T; onChange: (valor: T) => void; className?: string;
}) => (
  <div role="group" aria-label={rotulo} className={cn('flex flex-wrap gap-2', className)}>
    {opcoes.map(([id, nome]) => (
      <button
        key={id}
        type="button"
        aria-pressed={id === valor}
        onClick={() => onChange(id)}
        className={cn('min-h-11 rounded-full border-2 border-foreground px-4 text-base font-semibold transition-colors', id === valor ? 'bg-foreground text-background' : 'hover:bg-muted')}
      >
        {nome}
      </button>
    ))}
  </div>
);

/** Um número grande com o que ele quer dizer embaixo, dentro do painel azul. */
export const NumerosDoPainel: React.FC<{ itens: Numero[] }> = ({ itens }) => (
  <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-painel-trilho pt-6 lg:grid-cols-4">
    {itens.map(({ valor, texto }) => (
      <div key={texto} className="flex flex-col-reverse justify-end">
        <dt className="mt-1 text-base leading-snug text-painel-suave">{texto}</dt>
        <dd className="text-[28px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[34px]">{valor}</dd>
      </div>
    ))}
  </dl>
);

export const plural = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

/** Acima de dez horas os minutos só atrapalham. */
export const horas = (minutos: number) =>
  minutos <= 0 ? '0h' : minutos < 600 ? formatarMinutos(Math.round(minutos)) : `${Math.round(minutos / 60).toLocaleString('pt-BR')}h`;

/** Abaixo disso a porcentagem de acertos fica em vermelho. */
export const ACERTO_BAIXO = 60;

export const quando = (iso: string, hoje: string) =>
  iso === hoje ? 'hoje'
    : iso === addDaysISO(hoje, -1) ? 'ontem'
    : porExtenso(iso, iso.slice(0, 4) === hoje.slice(0, 4) || iso > addDaysISO(hoje, -300) ? 'd MMM' : 'd MMM yyyy').replace('.', '');

/** Cabeçalho e célula das tabelas de desempenho. */
export const TH = 'border-b-2 border-foreground pb-2 pr-3 text-left text-[15px] font-normal text-muted-foreground last:pr-0';
export const TD = 'border-b border-border py-3 pr-3 last:pr-0';

export const SemPlano: React.FC<{ titulo: string }> = ({ titulo }) => (
  <TopoDaTela titulo={titulo} texto="Abra um plano de estudos para usar esta tela." />
);
