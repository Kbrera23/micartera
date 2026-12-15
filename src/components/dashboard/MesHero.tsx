import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { calcularRitmoMes, fraseRitmo } from '@/lib/ritmoMes';
import { cargosPendientes, gastadoHoy } from '@/lib/pendientesDelMes';
import { detectarTransferencia } from '@/lib/transferRules';
import { useBancoDelMes } from '@/hooks/useBancoDelMes';
import { Cifra } from '@/components/Cifra';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { Expense } from '@/hooks/useSupabaseFinances';

interface MesHeroProps {
  dineroLibre: number;
  monthlyIncome: number;
  rent: number;
  totalFixedExpenses: number;
  savingsDelMes: number;
  totalPurchaseGoalQuotas: number;
  variableSpentThisMonth: number;
  ingresosNetosDelMes: number;
  recurringExpenses: Expense[];
}

/**
 * La cifra del mes: lo que queda para gastar, la barra de ritmo
 * (gastado frente a días pasados) y la cuenta que lleva a esa cifra.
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
  recurringExpenses,
}: MesHeroProps) => {
  const hoy = useMemo(() => new Date(), []);
  const r = calcularRitmoMes(dineroLibre, variableSpentThisMonth, ingresosNetosDelMes, hoy);
  const banco = useBancoDelMes();
  const [verCuenta, setVerCuenta] = useState(false);

  const finDeMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0)
    .toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

  const negativo = r.quedan < 0;
  const relleno = Math.min(1, Math.max(0, r.fraccionGastada));
  const vaRapido = r.estado === 'justo' || r.estado === 'pasado';

  // Al abrir, la barra se llena hasta lo gastado (el único movimiento de la pantalla)
  const [lleno, setLleno] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setLleno(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Con el banco: fijos que aún no han pasado y lo gastado hoy
  const pendientes = useMemo(
    () => (banco.hayBanco ? cargosPendientes(recurringExpenses, banco.movimientos, hoy) : []),
    [banco.hayBanco, banco.movimientos, recurringExpenses, hoy],
  );
  const totalPendiente = pendientes.reduce((s, c) => s + c.amount, 0);
  const hoyGastado = useMemo(
    () => (banco.hayBanco ? gastadoHoy(banco.movimientos, c => !!detectarTransferencia(c, banco.traspasos), hoy) : 0),
    [banco.hayBanco, banco.movimientos, banco.traspasos, hoy],
  );

  const filas: { etiqueta: string; valor: number; signo: '+' | '−'; nota?: string }[] = [
    { etiqueta: 'Nómina', valor: monthlyIncome, signo: '+' },
    { etiqueta: 'Alquiler y gastos fijos', valor: rent + totalFixedExpenses, signo: '−' },
  ];
  if (savingsDelMes > 0) filas.push({ etiqueta: 'Apartado a ahorro', valor: savingsDelMes, signo: '−' });
  if (totalPurchaseGoalQuotas > 0) filas.push({ etiqueta: 'Cuotas de tus metas', valor: totalPurchaseGoalQuotas, signo: '−' });
  filas.push({
    etiqueta: 'Gastado en el día a día',
    valor: r.gastado,
    signo: '−',
    nota: ingresosNetosDelMes > 0 ? `Ya descontados ${formatCurrency(ingresosNetosDelMes)} de ingresos extra` : undefined,
  });

  return (
    <section aria-labelledby="mes-hero" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-14">
      {/* La cifra */}
      <div>
        <p id="mes-hero" className="text-[15px] text-muted-foreground">
          {negativo ? 'Te has pasado' : 'Te quedan'}
        </p>
        <Cifra
          valor={Math.abs(r.quedan)}
          className={cn('mt-1 text-[80px] sm:text-[100px] lg:text-[116px]', negativo ? 'text-expense' : 'text-foreground')}
        />
        <p className="mt-3 text-[15px] text-muted-foreground">
          hasta el {finDeMes}, {r.diasRestantes === 1 ? 'queda 1 día' : `quedan ${r.diasRestantes} días`}
        </p>

        {/* Ritmo: barra = parte del margen gastada; marca = hoy */}
        <div className="mt-10 max-w-xl">
          <div
            className="relative h-2 rounded-full bg-secondary"
            role="img"
            aria-label={`Gastado el ${Math.round(r.fraccionGastada * 100)} % del margen; hoy es el día ${r.dia} de ${r.diasMes}`}
          >
            <div
              className={cn(
                'absolute inset-y-0 left-0 rounded-full transition-[width] duration-1000 ease-out motion-reduce:transition-none',
                vaRapido ? 'bg-expense' : 'bg-foreground',
              )}
              style={{ width: `${(lleno ? relleno : 0) * 100}%` }}
            />
            <div
              className="absolute -top-1.5 -bottom-1.5 w-0.5 rounded-full bg-foreground/60"
              style={{ left: `calc(${r.fraccionMes * 100}% - 1px)` }}
              aria-hidden
            >
              <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[11px] text-muted-foreground">hoy</span>
            </div>
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground tabular">
            <span>Gastado {Math.round(r.fraccionGastada * 100)} % del margen</span>
            <span>Día {r.dia} de {r.diasMes}</span>
          </div>
          <p className={cn('mt-4 text-[15px] leading-snug', vaRapido ? 'text-expense' : 'text-foreground')}>
            {fraseRitmo(r, formatCurrency)}
          </p>

          {/* Hoy y lo que queda por pasar (solo con el banco conectado) */}
          {banco.hayBanco && (
            <div className="mt-5 space-y-1.5 text-sm text-muted-foreground">
              {r.porDia > 0 && (
                <p>
                  Hoy llevas{' '}
                  <span className={cn('font-mono font-medium', hoyGastado > r.porDia ? 'text-expense' : 'text-foreground')}>
                    {formatCurrency(hoyGastado)}
                  </span>{' '}
                  de unos {formatCurrency(r.porDia)}.
                </p>
              )}
              {pendientes.length > 0 && (
                <p>
                  Aún tienen que pasar{' '}
                  {pendientes.slice(0, 3).map((c, i, arr) => (
                    <span key={c.name}>
                      <span className="text-foreground">{c.name}</span>
                      {c.dia ? ` (día ${c.dia})` : ''}
                      {i < arr.length - 2 ? ', ' : i === arr.length - 2 ? ' y ' : ''}
                    </span>
                  ))}
                  {pendientes.length > 3 && ` y ${pendientes.length - 3} más`}
                  , por <span className="font-mono text-foreground">{formatCurrency(totalPendiente)}</span>. Ya están descontados.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* La cuenta que lleva a la cifra (plegada en el móvil) */}
      <TooltipProvider delayDuration={100}>
        <div className="lg:pt-8">
          <button
            type="button"
            onClick={() => setVerCuenta(v => !v)}
            aria-expanded={verCuenta}
            className="flex items-center gap-1.5 text-sm font-medium text-foreground lg:hidden"
          >
            De dónde sale esta cifra
            <ChevronDown className={cn('h-4 w-4 transition-transform', verCuenta && 'rotate-180')} />
          </button>
          <dl className={cn('text-sm', verCuenta ? 'mt-2 block' : 'hidden', 'lg:mt-0 lg:block')}>
            {filas.map(f => (
              <div key={f.etiqueta} className="flex items-baseline justify-between gap-4 border-b border-border py-2.5">
                <dt className="text-muted-foreground">
                  {f.etiqueta}
                  {f.nota && <span className="block text-[11px] leading-tight text-muted-foreground">{f.nota}</span>}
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
                    <button type="button" className="text-muted-foreground hover:text-foreground" aria-label="Qué cuenta esta cifra">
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
        </div>
      </TooltipProvider>
    </section>
  );
};
