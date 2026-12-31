import { useEffect, useState } from 'react';
import { supabase } from '../services/supabaseClient';
import { useAuthStore } from '../stores/useAuthStore';

/**
 * null enquanto verifica. Serve só para mostrar ou esconder telas:
 * quem protege os dados são as policies do banco.
 */
export const useIsAdmin = (): boolean | null => {
  const userId = useAuthStore(state => state.user?.id);
  const [resultado, setResultado] = useState<{ userId: string; admin: boolean } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelado = false;
    (async () => {
      const { data, error } = await (supabase as any)
        .from('profiles')
        .select('is_admin')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) console.error('Erro ao verificar administrador:', error);
      if (!cancelado) setResultado({ userId, admin: data?.is_admin === true });
    })();
    return () => {
      cancelado = true;
    };
  }, [userId]);

  if (!userId) return false;
  return resultado?.userId === userId ? resultado.admin : null;
};
