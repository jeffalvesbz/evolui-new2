import React from 'react';
import { useAuthStore } from '../stores/useAuthStore';
import { useModalStore } from '../stores/useModalStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import type { Theme } from '../types';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from './shadcn/dropdown-menu';

interface MenuContaProps {
  theme: Theme;
  toggleTheme: () => void;
  setActiveView: (view: string) => void;
  onAbrirBusca: () => void;
}

/** Tudo o que não é do dia a dia fica aqui. */
const MenuConta: React.FC<MenuContaProps> = ({ theme, toggleTheme, setActiveView, onAbrirBusca }) => {
  const { user, logout } = useAuthStore();
  const planType = useSubscriptionStore(state => state.planType);
  const { openEditalModal, openRegisterEditalModal } = useModalStore();

  if (!user) return null;

  const grupos: { label: string; acao: () => void }[][] = [
    [
      { label: 'Buscar', acao: onAbrirBusca },
      { label: 'Novo edital', acao: openRegisterEditalModal },
      { label: 'Meus editais', acao: () => openEditalModal('list') },
    ],
    [
      { label: theme === 'light' ? 'Tema escuro' : 'Tema claro', acao: toggleTheme },
      { label: 'Configurações', acao: () => setActiveView('configuracoes') },
      ...(planType !== 'premium' ? [{ label: 'Ver planos', acao: () => setActiveView('pagamento') }] : []),
      { label: 'Suporte no WhatsApp', acao: () => window.open('https://wa.me/5511999999999', '_blank', 'noopener,noreferrer') },
      { label: 'Sair', acao: logout },
    ],
  ];

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Sua conta"
        className="relative flex h-11 w-11 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground"
      >
        {user.name.charAt(0).toUpperCase()}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        {grupos.map((grupo, i) => (
          <React.Fragment key={i}>
            {i > 0 && <DropdownMenuSeparator />}
            {grupo.map(item => (
              <DropdownMenuItem key={item.label} onSelect={item.acao}>
                {item.label}
              </DropdownMenuItem>
            ))}
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default MenuConta;
