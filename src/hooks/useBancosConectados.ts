import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Bancos con conexión activa (su saldo lo pone la sincronización).
 * Se lee directamente de bank_connections (RLS: solo las tuyas).
 */
export const useBancosConectados = (): string[] => {
  const { user } = useAuth();
  const [bancos, setBancos] = useState<string[]>([]);
  useEffect(() => {
    if (!user) { setBancos([]); return; }
    let vivo = true;
    supabase
      .from('bank_connections' as any)
      .select('bank, status')
      .eq('user_id', user.id)
      .then(({ data }) => {
        if (!vivo) return;
        setBancos(((data || []) as any[]).filter(c => c.status !== 'pending').map(c => String(c.bank)));
      });
    return () => { vivo = false; };
  }, [user]);
  return bancos;
};
