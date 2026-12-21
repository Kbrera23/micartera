import { cn } from '@/lib/utils';
import { formatCurrency } from '@/lib/currency';

interface Props {
  /** Gastado en el día a día, un importe por día del mes. */
  porDia: number[];
  /** Día de hoy (1..n). */
  hoy: number;
  /** Lo que te tocaba al día de media (la línea). */
  media: number;
  /** Lo que puedes gastar cada día que queda. */
  puedes: number;
  className?: string;
}

/**
 * El mes en barras, una por día: verde si ese día gastaste menos que la media,
 * rojo si más; los días que faltan, en gris con lo que te toca. Hoy va marcado.
 */
export const MesEnDias = ({ porDia, hoy, media, puedes, className }: Props) => {
  const n = porDia.length;
  const tope = Math.max(...porDia, media * 1.6, puedes * 1.6, 1);
  const pct = (v: number) => `${Math.max(1.5, Math.min(100, (v / tope) * 100))}%`;
  const diasPorEncima = porDia.slice(0, hoy - 1).filter(v => v > media).length;

  return (
    <div className={className}>
      <div
        className="relative flex h-32 items-end gap-[3px] border-b border-input lg:h-44 lg:gap-[5px]"
        role="img"
        aria-label={`Gasto de cada día del mes. ${diasPorEncima} ${diasPorEncima === 1 ? 'día' : 'días'} por encima de ${formatCurrency(media)}, tu media diaria. Hoy es el día ${hoy} de ${n}.`}
      >
        {media > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-muted-foreground opacity-50"
            style={{ bottom: pct(media) }}
            aria-hidden
          />
        )}
        {porDia.map((v, i) => {
          const dia = i + 1;
          const pasado = dia < hoy;
          const esHoy = dia === hoy;
          const valor = pasado ? v : esHoy ? Math.max(v, puedes) : puedes;
          return (
            <div
              key={dia}
              aria-hidden
              className={cn(
                'flex-1 rounded-t-[2px]',
                pasado && (v > media ? 'bg-expense' : v > 0 ? 'bg-income' : 'bg-input'),
                esHoy && (v > puedes ? 'bg-expense' : 'bg-income'),
                esHoy && 'outline outline-[1.5px] outline-offset-2 outline-foreground',
                !pasado && !esHoy && 'bg-input',
              )}
              style={{ height: pasado && v === 0 ? '1.5%' : pct(valor) }}
            />
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>1</span>
        <span className="font-semibold text-foreground">hoy, {hoy}</span>
        <span>{n}</span>
      </div>
      {media > 0 && (
        <p className="mt-3 text-[13px] leading-snug text-muted-foreground">
          La línea marca {formatCurrency(media)} al día, lo que te tocaba de media. Las barras rojas son días por encima.
        </p>
      )}
    </div>
  );
};
