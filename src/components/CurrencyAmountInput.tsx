import { useEffect, useState } from 'react';

interface Props {
  /** Valor numérico como string con punto decimal (lo que espera parseFloat), p.ej. "48.1". */
  value: string;
  /** Se llama con el mismo formato (punto decimal) en cada cambio. */
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  autoFocus?: boolean;
}

const aNumero = (s: string): number => parseFloat((s || '').replace(',', '.')) || 0;
// Con decimales (48 -> "48,00") salvo que esté vacío, para que el campo nunca
// muestre un número a secas o con un solo decimal ("48,1").
const aTextoEs = (dotStr: string) => {
  if (!dotStr || !dotStr.trim()) return '';
  const n = aNumero(dotStr);
  return n.toFixed(2).replace('.', ',');
};

/**
 * Campo de importe con coma decimal («48,10»), en vez del input numérico con
 * punto y flechas del navegador («48.1»). Internamente sigue trabajando con
 * punto decimal (lo que espera parseFloat en el resto de la app).
 */
export const CurrencyAmountInput = ({ value, onChange, placeholder = '0,00', disabled, className, id, autoFocus }: Props) => {
  const [texto, setTexto] = useState(() => aTextoEs(value));

  useEffect(() => {
    // Solo resincroniza si el valor externo cambió "de verdad" (evita saltos de cursor al teclear).
    if (aNumero(texto) !== aNumero(value)) setTexto(aTextoEs(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const manejarCambio = (e: React.ChangeEvent<HTMLInputElement>) => {
    let t = e.target.value.replace(/[^0-9,]/g, '');
    const partes = t.split(',');
    if (partes.length > 2) t = partes[0] + ',' + partes.slice(1).join('');
    setTexto(t);
    onChange(t.replace(',', '.'));
  };

  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      value={texto}
      onChange={manejarCambio}
      placeholder={placeholder}
      disabled={disabled}
      autoFocus={autoFocus}
      className={className}
    />
  );
};
