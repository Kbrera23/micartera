import type { BankType } from '@/hooks/useSupabaseFinances';

const BANK_NAME: Record<BankType, string> = {
  santander: 'Santander',
  lacaixa: 'CaixaBank',
  ing: 'ING',
  revolut: 'Revolut',
  bbva: 'BBVA',
  traderepublic: 'Trade Republic',
};

/** Punto de color apagado del banco + nombre. */
export const BankLogo = ({ bankId }: { bankId: BankType }) => (
  <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
    <span className="h-2 w-2 rounded-full" style={{ background: `hsl(var(--${bankId}))` }} aria-hidden />
    {BANK_NAME[bankId] ?? bankId}
  </span>
);
