import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { nombreBanco } from '@/lib/netWorth';
import { Cifra } from '@/components/Cifra';
import type { FlujoMes } from '@/lib/flujoMes';

interface Props {
  /** Cuentas del día a día con su saldo del banco (Santander, CaixaBank…). */
  cuentas: { banco: string; saldo: number }[];
  flujo: FlujoMes;
  nombreMes: string;
}

/**
 * Arriba del todo: el saldo de tus cuentas del día a día, tal como lo da el
 * banco, y cómo va el mes: lo que ha entrado, lo que ha salido y lo ahorrado.
 */
export const SaldoDelMes = ({ cuentas, flujo, nombreMes }: Props) => {
  const saldo = cuentas.reduce((s, c) => s + c.saldo, 0);
  const sube = flujo.balance >= 0;

  return (
    <section aria-labelledby="saldo" className="space-y-8">
      <div>
        <h1 id="saldo" className="text-[17px] font-medium text-foreground/80">Saldo</h1>
        <Cifra valor={saldo} className={cn('mt-1.5 text-[72px] lg:text-[92px]', saldo < 0 ? 'text-expense' : 'text-foreground')} />
        {cuentas.length > 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            {cuentas.map((c, i) => (
              <span key={c.banco}>
                {i > 0 && (i === cuentas.length - 1 ? ' y ' : ', ')}
                {nombreBanco(c.banco)} <span className="font-mono text-foreground">{formatCurrency(c.saldo)}</span>
              </span>
            ))}
            , según el banco.
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        <div>
          <dt className="text-sm text-muted-foreground">Ha entrado en {nombreMes}</dt>
          <dd className="mt-1 font-mono text-[22px] font-bold text-income">+{formatCurrency(flujo.entradas)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Has gastado</dt>
          <dd className="mt-1 font-mono text-[22px] font-bold text-foreground">−{formatCurrency(flujo.salidas)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Has ahorrado</dt>
          <dd className="mt-1 font-mono text-[22px] font-bold text-foreground">{formatCurrency(flujo.ahorrado)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Balance del mes</dt>
          <dd className={cn('mt-1 font-mono text-[22px] font-bold', sube ? 'text-income' : 'text-expense')}>
            {sube ? '+' : '−'}{formatCurrency(Math.abs(flujo.balance))}
          </dd>
        </div>
      </dl>
      <p className="-mt-3 text-[13px] leading-snug text-muted-foreground">
        El balance es lo que el mes suma o resta a tu saldo. Lo que mandas a tus cuentas de ahorro no cuenta como gasto.
      </p>
    </section>
  );
};
