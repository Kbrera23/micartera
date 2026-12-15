import { useEffect, useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { calcularRitmoMes, fraseRitmo } from '@/lib/ritmoMes';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface MesHeroProps {
  dineroLibre: number;
  monthlyIncome: number;
  rent: number;
  totalFixedExpenses: number;
  savingsDelMes: number;
  totalPurchaseGoalQuotas: number;
  variableSpentThisMonth: number;
  ingresosNetosDelMes: number;
}

/**
 * La cifra del mes: lo que queda para gastar, la barra de ritmo
 * (gastado frente a días pasados) y, al lado, la cuenta que lleva a esa cifra.
 */
export const MesHero = ({
  dineroLibre,
  monthlyIncome,
  rent,
  totalFixedExpenses,
  savingsDelMes,
  totalPurchaseGoalQuotas,
  variableSpentThisMonth,
  ingresosNetosDelMes,
}: MesHeroProps) => {
  const hoy = useMemo(() => new Date(), []);
  const r = calcularRitmoMes(dineroLibre, variableSpentThisMonth, ingresosNetosDelMes, hoy);
  const finDeMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0)
    .toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

  const negativo = r.quedan < 0;
  const relleno = Math.min(1, Math.max(0, r.fraccionGastada));
  // Al abrir, la barra se llena hasta lo gastado (el único movimiento de la pantalla)
  const [lleno, setLleno] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setLleno(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const vaRapido = r.estado === 'justo' || r.estado === 'pasado';

  const filas: { etiqueta: string; valor: number; signo: '+' | '−'; nota?: string }[] = [
    { etiqueta: 'Nómina', valor: monthlyIncome, signo: '+' },
    { etiqueta: 'Alquiler y gastos fijos', valor: rent + totalFixedExpenses, signo: '−' },
  ];
  if (savingsDelMes > 0) filas.push({ etiqueta: 'Ahorrado este mes', valor: savingsDelMes, signo: '−' });
  if (totalPurchaseGoalQuotas > 0) filas.push({ etiqueta: 'Cuotas de tus metas', valor: totalPurchaseGoalQuotas, signo: '−' });
  filas.push({
    etiqueta: 'Gastado en el día a día',
    valor: r.gastado,
    signo: '−',
    nota: ingresosNetosDelMes > 0 ? `Ya descontados ${formatCurrency(ingresosNetosDelMes)} de ingresos extra` : undefined,
  });

  return (
    <section aria-labelledby="mes-hero" className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-14">
      {/* La cifra */}
      <div>
        <p id="mes-hero" className="text-[15px] text-muted-foreground">
          {negativo ? 'Te has pasado' : 'Te quedan'}
        </p>
        <p
          className={cn(
            'cifra mt-1 text-[76px] sm:text-[96px] lg:text-[112px]',
            negativo ? 'text-expense' : 'text-foreground',
          )}
        >
          {formatCurrency(Math.abs(r.quedan))}
        </p>
        <p className="mt-3 text-[15px] text-muted-foreground">
          hasta el {finDeMes}, {r.diasRestantes === 1 ? 'queda 1 día' : `quedan ${r.diasRestantes} días`}
        </p>

        {/* Ritmo: barra = parte del margen gastada; marca = día de hoy */}
        <div className="mt-8 max-w-xl">
          <div className="relative h-2 rounded-full bg-secondary" role="img" aria-label={`Gastado el ${Math.round(r.fraccionGastada * 100)} % del margen; hoy es el día ${r.dia} de ${r.diasMes}`}>
            <div
              className={cn('absolute inset-y-0 left-0 rounded-full transition-[width] duration-1000 ease-out motion-reduce:transition-none', vaRapido ? 'bg-expense' : 'bg-foreground')}
              style={{ width: `${(lleno ? relleno : 0) * 100}%` }}
            />
            <div
              className="absolute -top-1.5 -bottom-1.5 w-0.5 rounded-full bg-foreground/70"
              style={{ left: `calc(${r.fraccionMes * 100}% - 1px)` }}
              aria-hidden
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground tabular">
            <span>Gastado {Math.round(r.fraccionGastada * 100)} % del margen</span>
            <span>Día {r.dia} de {r.diasMes}</span>
          </div>
          <p className={cn('mt-4 text-[15px] leading-snug', vaRapido ? 'text-expense' : 'text-foreground')}>
            {fraseRitmo(r, formatCurrency)}
          </p>
        </div>
      </div>

      {/* La cuenta que lleva a la cifra */}
      <TooltipProvider delayDuration={100}>
        <dl className="self-end text-sm">
          {filas.map(f => (
            <div key={f.etiqueta} className="flex items-baseline justify-between gap-4 border-b border-border py-2.5">
              <dt className="text-muted-foreground">
                {f.etiqueta}
                {f.nota && <span className="block text-[11px] leading-tight text-muted-foreground/80">{f.nota}</span>}
              </dt>
              <dd className={cn('font-mono font-medium', f.signo === '+' ? 'text-income' : 'text-foreground')}>
                {f.signo === '+' ? '+' : '−'}{formatCurrency(f.valor)}
              </dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 pt-3">
            <dt className="flex items-center gap-1.5 font-medium text-foreground">
              {negativo ? 'Te has pasado' : 'Te quedan'}
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="text-muted-foreground/70 hover:text-foreground" aria-label="Qué cuenta esta cifra">
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-[240px] text-xs leading-snug">
                  Tu margen de gasto de este mes. No es el saldo del banco, que incluye dinero de meses anteriores.
                </TooltipContent>
              </Tooltip>
            </dt>
            <dd className={cn('font-mono font-semibold', negativo ? 'text-expense' : 'text-foreground')}>
              {formatCurrency(r.quedan)}
            </dd>
          </div>
        </dl>
      </TooltipProvider>
    </section>
  );
};
