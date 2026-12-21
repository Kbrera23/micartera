import { cn } from '@/lib/utils';
import { formatCurrency } from '@/lib/currency';

interface Props {
  /** Lo que ha salido cada día del mes: [día 1, día 2, …]. */
  porDia: number[];
  /** Día de hoy (1..n). */
  hoy: number;
  nombreMes: string;
  className?: string;
}

/** Lo que has gastado cada día del mes, en una barra por día. Hoy va marcado. */
export const MesEnDias = ({ porDia, hoy, nombreMes, className }: Props) => {
  const n = porDia.length;
  const tope = Math.max(...porDia, 1);
  const pasados = porDia.slice(0, hoy);
  const maxDia = pasados.reduce((best, v, i) => (v > pasados[best] ? i : best), 0);
  const diasConGasto = pasados.filter(v => v > 0).length;
  const total = pasados.reduce((s, v) => s + v, 0);

  return (
    <section aria-labelledby="dia-a-dia" className={className}>
      <h2 id="dia-a-dia" className="text-[19px] font-bold tracking-tight">Día a día</h2>
      <div
        className="relative mt-4 flex h-32 items-end gap-[3px] border-b border-input lg:h-40 lg:gap-[5px]"
        role="img"
        aria-label={`Gasto de cada día de ${nombreMes}. El día que más, el ${maxDia + 1}: ${formatCurrency(pasados[maxDia] || 0)}.`}
      >
        {porDia.map((v, i) => {
          const dia = i + 1;
          const futuro = dia > hoy;
          return (
            <div
              key={dia}
              aria-hidden
              className={cn(
                'flex-1 rounded-t-[2px]',
                futuro ? 'bg-transparent' : v > 0 ? 'bg-foreground' : 'bg-input',
                dia === hoy && 'outline outline-[1.5px] outline-offset-2 outline-foreground',
              )}
              style={{ height: futuro || v === 0 ? '2%' : `${Math.max(3, (v / tope) * 100)}%` }}
            />
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>1</span>
        <span className="font-semibold text-foreground">hoy, {hoy}</span>
        <span>{n}</span>
      </div>
      {total > 0 && (
        <p className="mt-3 text-[13px] leading-snug text-muted-foreground">
          Has gastado {diasConGasto} de {hoy} días, unos {formatCurrency(total / hoy)} al día de media. El día que más, el {maxDia + 1}: {formatCurrency(pasados[maxDia])}.
        </p>
      )}
    </section>
  );
};
