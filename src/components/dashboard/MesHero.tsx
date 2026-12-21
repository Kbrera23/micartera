import { useMemo } from 'react';
import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { calcularRitmoMes } from '@/lib/ritmoMes';
import { gastoPorDia } from '@/lib/gastoDelMes';
import { gastadoHoy, type MovBanco } from '@/lib/pendientesDelMes';
import { detectarTransferencia, type TransferRule } from '@/lib/transferRules';
import { Cifra } from '@/components/Cifra';
import { MesEnDias } from '@/components/dashboard/MesEnDias';
import type { Expense, Category } from '@/hooks/useSupabaseFinances';

interface MesHeroProps {
  dineroLibre: number;
  variableSpentThisMonth: number;
  ingresosNetosDelMes: number;
  expenses: Expense[];
  categories: Category[];
  banco: { hayBanco: boolean; movimientos: MovBanco[]; traspasos: TransferRule[] };
}

/**
 * Lo primero que ves: cuánto puedes gastar hoy (lo libre repartido entre los
 * días que quedan) y el mes en una barra por día.
 */
export const MesHero = ({
  dineroLibre,
  variableSpentThisMonth,
  ingresosNetosDelMes,
  expenses,
  categories,
  banco,
}: MesHeroProps) => {
  const hoy = useMemo(() => new Date(), []);
  const r = calcularRitmoMes(dineroLibre, variableSpentThisMonth, ingresosNetosDelMes, hoy);
  const porDia = useMemo(() => gastoPorDia(expenses, categories, hoy), [expenses, categories, hoy]);
  const media = r.margen > 0 ? r.margen / r.diasMes : 0;
  const negativo = r.quedan <= 0;

  const hoyBanco = useMemo(
    () => (banco.hayBanco ? gastadoHoy(banco.movimientos, c => !!detectarTransferencia(c, banco.traspasos), hoy) : 0),
    [banco.hayBanco, banco.movimientos, banco.traspasos, hoy],
  );
  // Lo de hoy: lo que ya diga el banco o lo apuntado, lo que sea mayor
  const hoyGastado = Math.max(hoyBanco, porDia[r.dia - 1] || 0);
  const porDiaConHoy = useMemo(() => {
    const d = [...porDia];
    d[r.dia - 1] = hoyGastado;
    return d;
  }, [porDia, r.dia, hoyGastado]);

  return (
    <section aria-labelledby="mes-hero" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-end lg:gap-12">
      <div>
        <h1 id="mes-hero" className="text-[17px] font-medium text-foreground/80">
          {negativo ? 'Te has pasado' : 'Hoy puedes gastar'}
        </h1>
        <Cifra
          valor={negativo ? Math.abs(r.quedan) : r.porDia}
          className={cn('mt-1.5 text-[76px] lg:text-[96px]', negativo ? 'text-expense' : 'text-income')}
        />
        <p className="mt-3 max-w-sm text-base leading-snug text-foreground/80">
          {negativo ? (
            <>Ya no queda margen este mes: lo que gastes hasta el {r.diasMes} se suma a lo que te has pasado.</>
          ) : (
            <>Te quedan <strong className="font-bold text-foreground">{formatCurrency(r.quedan)}</strong> libres para lo que queda de mes.</>
          )}
        </p>
        {hoyGastado > 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            Hoy llevas{' '}
            <span className={cn('font-mono font-semibold', !negativo && hoyGastado > r.porDia ? 'text-expense' : 'text-foreground')}>
              {formatCurrency(hoyGastado)}
            </span>.
          </p>
        )}
      </div>

      <MesEnDias porDia={porDiaConHoy} hoy={r.dia} media={media} puedes={negativo ? 0 : r.porDia} />
    </section>
  );
};
