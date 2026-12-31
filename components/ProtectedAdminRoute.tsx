import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { useAuthStore } from '../stores/useAuthStore';
import LoadingSpinner from './LoadingSpinner';
import { Button } from './ui/Button';

/** Só mostra a tela para administradores. Os dados são protegidos pelas policies do banco. */
export const ProtectedAdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();

  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (isAdmin === null) return <LoadingSpinner />;
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-2xl font-bold">Área do administrador</h1>
        <p className="mt-2 text-muted-foreground">Sua conta não tem acesso a esta página.</p>
        <Button className="mt-6" onClick={() => navigate('/dashboard')}>Voltar para Hoje</Button>
      </div>
    );
  }
  return <>{children}</>;
};
