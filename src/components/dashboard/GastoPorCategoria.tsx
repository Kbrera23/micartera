import { formatCurrency } from '@/lib/currency';
import type { FlujoMes } from '@/lib/flujoMes';

/** En qué se ha ido el dinero del mes: cada categoría, su importe y su parte del total. */
export const GastoPorCategoria = ({ flujo }: { flujo: FlujoMes }) => {
  if (flujo.porCategoria.length === 0) return null;
  const max = flujo.porCategoria[0].importe || 1;
  const total = flujo.salidas || 1;

  return (
    <section aria-labelledby="en-que-se-va">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="en-que-se-va" className="text-[19px] font-bold tracking-tight">En qué se va</h2>
        <span className="font-mono text-sm font-semibold">{formatCurrency(flujo.salidas)}</span>
      </div>
      <ul className="mt-3">
        {flujo.porCategoria.map(c => {
          const pct = Math.round((c.importe / total) * 100);
          return (
            <li key={c.nombre} className="space-y-1.5 py-2">
              <div className="flex items-baseline justify-between gap-4 text-[15px]">
                <span className="truncate">
                  {c.nombre}
                  <span className="ml-2 text-xs text-muted-foreground">{pct} %</span>
                </span>
                <span className="font-mono font-semibold">{formatCurrency(c.importe)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-secondary" aria-hidden>
                <div
                  className={c.nombre === 'Por revisar' ? 'h-full rounded-full bg-expense' : 'h-full rounded-full bg-foreground'}
                  style={{ width: `${Math.max(1, (c.importe / max) * 100)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Todo lo que ha salido de tus cuentas este mes, fijos incluidos. «Por revisar» son cargos que la app no aplica sola, como la liquidación de la tarjeta.
      </p>
    </section>
  );
};
