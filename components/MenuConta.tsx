import React, { useEffect, useRef, useState } from 'react';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { useAuthStore } from '../stores/useAuthStore';
import { useModalStore } from '../stores/useModalStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import type { Theme } from '../types';
import { SECAO_ADMIN } from './navegacao';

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
  const isAdmin = useIsAdmin();
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const aoClicar = (e: MouseEvent) => !raiz.current?.contains(e.target as Node) && setAberto(false);
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAberto(false);
      botao.current?.focus();
    };
    document.addEventListener('mousedown', aoClicar);
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('mousedown', aoClicar);
      document.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto]);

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
    ...(isAdmin ? [[{ label: SECAO_ADMIN.label, acao: () => setActiveView(SECAO_ADMIN.telas[0].id) }]] : []),
    [
      { label: theme === 'light' ? 'Tema escuro' : 'Tema claro', acao: toggleTheme },
      { label: 'Configurações', acao: () => setActiveView('configuracoes') },
      ...(planType !== 'premium' ? [{ label: 'Ver planos', acao: () => setActiveView('pagamento') }] : []),
      { label: 'Suporte no WhatsApp', acao: () => window.open('https://wa.me/5511999999999', '_blank', 'noopener,noreferrer') },
      { label: 'Sair', acao: logout },
    ],
  ];

  return (
    <div ref={raiz} className="relative">
      <button
        ref={botao}
        type="button"
        onClick={() => setAberto(v => !v)}
        aria-expanded={aberto}
        aria-label={temAviso ? 'Sua conta, há avisos' : 'Sua conta'}
        className="relative flex h-11 w-11 items-center justify-center rounded-full bg-foreground font-bold text-background"
      >
        {user.name.charAt(0).toUpperCase()}
        {temAviso && <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-background bg-destructive" />}
      </button>
      {aberto && (
        <div className="absolute right-0 top-14 z-50 max-h-[75dvh] w-72 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card shadow-xl">
          {grupos.map((grupo, i) => (
            <ul key={i} className="py-1.5">
              {grupo.map(item => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={() => { setAberto(false); item.acao(); }}
                    className="flex min-h-11 w-full items-center gap-2 px-4 text-left text-base hover:bg-muted focus-visible:outline-offset-[-3px]"
                  >
                    {item.label}
                    {item.marcado && <span className="h-2 w-2 rounded-full bg-destructive" />}
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
    </div>
  );
};

export default MenuConta;
