import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';

/**
 * Importe en grande con los céntimos a media altura: «808» manda,
 * «,44 €» acompaña. Para lectores de pantalla se lee el importe entero.
 */
export const Cifra = ({ valor, className }: { valor: number; className?: string }) => {
  const texto = formatCurrency(valor); // «1.234,56 €»
  const coma = texto.lastIndexOf(',');
  const entero = coma >= 0 ? texto.slice(0, coma) : texto;
  const resto = coma >= 0 ? texto.slice(coma).replace(/\s/g, ' ') : '';
  return (
    <span className={cn('cifra inline-flex items-start', className)} aria-label={texto}>
      <span aria-hidden>{entero}</span>
      {resto && (
        <span aria-hidden className="ml-[0.04em] mt-[0.09em] text-[0.48em] tracking-[-0.01em]">
          {resto}
        </span>
      )}
    </span>
  );
};
