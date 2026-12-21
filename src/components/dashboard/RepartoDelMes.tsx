import { useMemo } from 'react';
import { Info } from 'lucide-react';
import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { cargosPendientes, type MovBanco } from '@/lib/pendientesDelMes';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { Expense } from '@/hooks/useSupabaseFinances';

interface Props {
  monthlyIncome: number;
  rent: number;
  totalFixedExpenses: number;
  savingsDelMes: number;
  totalPurchaseGoalQuotas: number;
  variableSpentThisMonth: number;
  ingresosNetosDelMes: number;
  dineroLibre: number;
  recurringExpenses: Expense[];
  banco: { hayBanco: boolean; movimientos: MovBanco[] };
}

/**
 * Tu dinero del mes repartido en una barra (fijos, ahorro, gastado, libre),
 * la cuenta exacta debajo y lo que aún tiene que pasar.
 */
export const RepartoDelMes = ({
  monthlyIncome,
  rent,
  totalFixedExpenses,
  savingsDelMes,
  totalPurchaseGoalQuotas,
  variableSpentThisMonth,
  ingresosNetosDelMes,
  dineroLibre,
  recurringExpenses,
  banco,
}: Props) => {
  const hoy = useMemo(() => new Date(), []);
  // Los cobros extra solo cuentan hasta cubrir lo gastado (igual que «Te quedan»)
  const cobros = Math.min(ingresosNetosDelMes || 0, variableSpentThisMonth || 0);
  const entrada = monthlyIncome + cobros;
  const fijos = rent + totalFixedExpenses;
  const gastado = variableSpentThisMonth;
  const libre = dineroLibre;
  // Lo apartado (traspasos y categoría Ahorro) y las cuotas de tus metas.
  // Nómina y cobros − fijos − ahorro − gastado = libre, igual que «Te quedan».
  const ahorro = savingsDelMes + totalPurchaseGoalQuotas;

  const pendientes = useMemo(
    () => (banco.hayBanco ? cargosPendientes(recurringExpenses, banco.movimientos, hoy) : []),
    [banco.hayBanco, banco.movimientos, recurringExpenses, hoy],
  );

  const base = Math.max(entrada, fijos + ahorro + gastado, 1);
  const tramos = [
    { nombre: 'Alquiler y gastos fijos', valor: fijos, color: 'bg-foreground' },
    { nombre: 'Apartado a ahorro y metas', valor: ahorro, color: 'bg-income/35' },
    { nombre: 'Gastado en el día a día', valor: gastado, color: 'bg-muted-foreground/70' },
    { nombre: 'Libre', valor: Math.max(0, libre), color: 'bg-income' },
  ].filter(t => t.valor > 0);

  return (
    <section className="space-y-4" aria-labelledby="reparto">
      <h2 id="reparto" className="text-[19px] font-bold tracking-tight">Tu dinero del mes</h2>

      <div
        className="flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-secondary"
        role="img"
        aria-label={tramos.map(t => `${t.nombre} ${Math.round((t.valor / base) * 100)} %`).join(', ')}
      >
        {tramos.map(t => (
          <div key={t.nombre} className={t.color} style={{ width: `${(t.valor / base) * 100}%` }} />
        ))}
      </div>

      <dl className="space-y-2.5 text-[15px]">
        <div className="flex justify-between gap-4">
          <dt className="text-foreground/80">{cobros > 0 ? 'Nómina y cobros' : 'Nómina'}</dt>
          <dd className="font-mono font-semibold">{formatCurrency(entrada)}</dd>
        </div>
        {tramos.filter(t => t.nombre !== 'Libre').map(t => (
          <div key={t.nombre} className="flex justify-between gap-4">
            <dt className="flex items-center gap-2">
              <span className={cn('h-2.5 w-2.5 shrink-0 rounded-[3px]', t.color)} aria-hidden />
              {t.nombre}
            </dt>
            <dd className="font-mono">−{formatCurrency(t.valor)}</dd>
          </div>
        ))}
        <TooltipProvider delayDuration={100}>
          <div className="flex justify-between gap-4 border-t border-border pt-2.5 font-bold">
            <dt className="flex items-center gap-2">
              <span className={cn('h-2.5 w-2.5 shrink-0 rounded-[3px]', libre < 0 ? 'bg-expense' : 'bg-income')} aria-hidden />
              {libre < 0 ? 'Te has pasado' : 'Libre'}
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="text-muted-foreground hover:text-foreground" aria-label="Qué cuenta esta cifra">
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-[240px] text-xs leading-snug">
                  Tu margen de gasto de este mes. No es el saldo del banco, que incluye dinero de meses anteriores.
                </TooltipContent>
              </Tooltip>
            </dt>
            <dd className={cn('font-mono', libre < 0 ? 'text-expense' : 'text-income')}>{formatCurrency(libre)}</dd>
          </div>
        </TooltipProvider>
      </dl>

      {pendientes.length > 0 && (
        <div className="mt-2 space-y-2 rounded-2xl bg-secondary p-4">
          <h3 className="text-[15px] font-bold">Aún tiene que pasar</h3>
          <ul className="space-y-1.5 text-[15px]">
            {pendientes.map(c => (
              <li key={c.name} className="flex justify-between gap-4">
                <span>{c.name}{c.dia ? `, el día ${c.dia}` : ''}</span>
                <span className="font-mono">{formatCurrency(c.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-muted-foreground">
            {pendientes.length === 1 ? 'Ya está descontado' : 'Ya están descontados'} de lo libre.
          </p>
        </div>
      )}
    </section>
  );
};
