import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { MovMes } from '@/lib/flujoMes';
import type { TransferRule } from '@/lib/transferRules';

/**
 * Movimientos del banco de este mes (revisados o no) y las reglas de traspasos.
 * Solo lectura; con ellos se calcula el mes (entradas, salidas, categorías).
 * `hayBanco` es false si no hay ningún movimiento sincronizado.
 */
export const useBancoDelMes = () => {
  const { user } = useAuth();
  const [estado, setEstado] = useState<{ movimientos: MovMes[]; traspasos: TransferRule[]; listo: boolean }>({
    movimientos: [], traspasos: [], listo: false,
  });

  useEffect(() => {
    if (!user) return;
    let vivo = true;
    const hoy = new Date();
    const desde = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`;
    Promise.all([
      supabase
        .from('bank_transactions' as any)
        .select('id, booking_date, amount, concepto, clase, categoria')
        .eq('user_id', user.id)
        .gte('booking_date', desde),
      supabase
        .from('transfer_rules')
        .select('patron_concepto, banco_destino, etiqueta, activa')
        .eq('user_id', user.id),
    ]).then(([mov, reglas]) => {
      if (!vivo) return;
      setEstado({
        movimientos: ((mov.data || []) as any[])
          .filter(m => String(m.booking_date || '') >= desde)
          .map(m => ({
            id: String(m.id), booking_date: String(m.booking_date), amount: Number(m.amount), concepto: String(m.concepto || ''),
            clase: m.clase ?? null, categoria: m.categoria ?? null,
          })),
        traspasos: (reglas.data || []) as TransferRule[],
        listo: true,
      });
    }).catch(() => vivo && setEstado(e => ({ ...e, listo: true })));
    return () => { vivo = false; };
  }, [user]);

  return { ...estado, hayBanco: estado.movimientos.length > 0 };
};
