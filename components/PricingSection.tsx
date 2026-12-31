import React from 'react';
import { CheckIcon } from './icons';
import { Button } from './ui/Button';

const PLANOS = [
  { nome: 'Grátis', preco: 'R$ 0', itens: ['1 edital', '50 flashcards manuais por mês', '5 questões com IA por dia', 'Painel básico'] },
  { nome: 'Pro', preco: 'R$ 29,90', itens: ['3 editais', '500 flashcards por mês', '30 questões com IA por dia', '5 correções de redação por mês', 'Painel completo'] },
  {
    nome: 'Premium', preco: 'R$ 49,90', destaque: true,
    itens: ['Editais ilimitados', '2.000 flashcards por mês', '100 questões com IA por dia', '15 correções de redação por mês', 'Trilha e metas do dia com replanejamento'],
  },
];

export const PricingSection: React.FC<{ onSelect: () => void }> = ({ onSelect }) => (
  <section id="planos" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
    <h2 className="text-3xl font-bold sm:text-4xl">Planos</h2>
    <p className="mt-2 text-lg text-muted-foreground">Comece grátis. Mude ou cancele quando quiser.</p>
    <div className="mt-10 grid gap-5 md:grid-cols-3">
      {PLANOS.map(({ nome, preco, itens, destaque }) => (
        <div key={nome} className={`flex flex-col rounded-3xl p-7 ${destaque ? 'bg-mata text-mata-foreground' : 'border border-border bg-card'}`}>
          <h3 className="text-xl font-semibold">{nome}</h3>
          <p className="mt-3"><span className="font-display text-4xl font-bold">{preco}</span> por mês</p>
          <ul className="mb-8 mt-6 flex-1 space-y-3">
            {itens.map(item => (
              <li key={item} className="flex gap-3">
                <CheckIcon className={`mt-0.5 h-5 w-5 shrink-0 ${destaque ? 'text-mata-foreground' : 'text-primary'}`} weight="bold" />
                {item}
              </li>
            ))}
          </ul>
          <Button fullWidth variant={destaque ? 'marca' : 'outline'} onClick={onSelect}>{preco === 'R$ 0' ? 'Criar conta grátis' : `Começar no ${nome}`}</Button>
        </div>
      ))}
    </div>
  </section>
);
