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
  onAbrirAvisos: () => void;
  temAviso: boolean;
}

/** Tudo o que não é do dia a dia fica aqui. */
const MenuConta: React.FC<MenuContaProps> = ({ theme, toggleTheme, setActiveView, onAbrirBusca, onAbrirAvisos, temAviso }) => {
  const { user, logout } = useAuthStore();
  const planType = useSubscriptionStore(state => state.planType);
  const { openEditalModal, openRegisterEditalModal, openConviteModal } = useModalStore();

  if (!user) return null;

  const grupos: { label: string; acao: () => void; marcado?: boolean }[][] = [
    [
      { label: 'Avisos', acao: onAbrirAvisos, marcado: temAviso },
      { label: 'Buscar', acao: onAbrirBusca },
    ],
    [
      { label: 'Novo edital', acao: openRegisterEditalModal },
      { label: 'Meus editais', acao: () => openEditalModal('list') },
      { label: 'Tenho um código do mentor', acao: openConviteModal },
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
        aria-label={temAviso ? 'Sua conta, há avisos' : 'Sua conta'}
        className="relative flex h-11 w-11 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground"
      >
        {user.name.charAt(0).toUpperCase()}
        {temAviso && <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-background bg-destructive" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        {grupos.map((grupo, i) => (
          <React.Fragment key={i}>
            {i > 0 && <DropdownMenuSeparator />}
            {grupo.map(item => (
              <DropdownMenuItem key={item.label} onSelect={item.acao}>
                {item.label}
                {item.marcado && <span className="h-2 w-2 rounded-full bg-destructive" />}
              </DropdownMenuItem>
            ))}
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default MenuConta;
