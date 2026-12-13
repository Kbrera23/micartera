import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { BankType } from '@/hooks/useSupabaseFinances';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface BankData {
  id: BankType;
  name: string;
  amount: number;
  bgColor: string;
}

interface MinimalBankCardsProps {
  userBanks: { bank: BankType; initial_balance: number }[];
  monthlyIncome: number;
  savingsGoal: number;
  totalSubscriptions: number;
  reserveFund: number;
  rent: number;
  savingsByBank?: Record<string, number>;
}

const BANK_NAME: Record<BankType, string> = {
  santander: 'Santander',
  lacaixa: 'CaixaBank',
  ing: 'ING',
  revolut: 'Revolut',
  bbva: 'BBVA',
  traderepublic: 'Trade Republic',
};

// Interés anual de las cuentas remuneradas (0,03 = 3% anual).
// Los bancos que no aparecen aquí no muestran nada.
const BANK_ANNUAL_INTEREST: Partial<Record<BankType, number>> = {
  traderepublic: 0.03, // 3% anual
};

/** Punto de color apagado del banco + nombre. */
export const BankLogo = ({ bankId }: { bankId: BankType }) => (
  <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
    <span className="h-2 w-2 rounded-full" style={{ background: `hsl(var(--${bankId}))` }} aria-hidden />
    {BANK_NAME[bankId] ?? bankId}
  </span>
);

export const MinimalBankCards = ({
  userBanks,
  monthlyIncome,
  savingsGoal,
  totalSubscriptions,
  reserveFund,
  rent,
  savingsByBank = {},
}: MinimalBankCardsProps) => {
  const getInitialBalance = (bankId: BankType) => {
    const bank = userBanks.find(b => b.bank === bankId);
    return bank?.initial_balance || 0;
  };

  // Modelo A: saldos reales. Santander = saldo real leído del extracto.
  // Caixa/Revolut/ING = saldo base (de Ajustes) + transferencias detectadas (savingsByBank).
  const withSavings = (id: BankType) => getInitialBalance(id) + (savingsByBank[id] || 0);

  const allBanks: BankData[] = [
    { id: 'santander', name: 'Santander', amount: withSavings('santander'), bgColor: 'bg-santander' },
    { id: 'lacaixa', name: 'CaixaBank', amount: withSavings('lacaixa'), bgColor: 'bg-lacaixa' },
    { id: 'ing', name: 'ING', amount: withSavings('ing'), bgColor: 'bg-ing' },
    { id: 'revolut', name: 'Revolut', amount: withSavings('revolut'), bgColor: 'bg-revolut' },
    { id: 'bbva', name: 'BBVA', amount: withSavings('bbva'), bgColor: 'bg-bbva' },
    { id: 'traderepublic', name: 'Trade Republic', amount: withSavings('traderepublic'), bgColor: 'bg-traderepublic' },
  ];

  const activeBankIds = userBanks.map(b => b.bank);
  const activeBanks = allBanks.filter(b => activeBankIds.includes(b.id));

  if (activeBanks.length === 0) return null;

  const total = activeBanks.reduce((acc, b) => acc + b.amount, 0);

  return (
    <TooltipProvider delayDuration={100}>
      <div className="glass-card rounded-xl">
        <div className="flex items-baseline justify-between px-5 pt-5 pb-3">
          <h3 className="text-sm font-medium text-foreground">Cuentas</h3>
          <span className="text-xs text-muted-foreground">Saldo actual</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-border">
          {activeBanks.map((bank, idx) => {
            const annual = BANK_ANNUAL_INTEREST[bank.id];
            return (
              <div
                key={bank.id}
                className={cn(
                  'p-5 border-border',
                  idx % 2 === 1 && 'border-l',
                  idx >= 2 && 'border-t lg:border-t-0',
                  idx > 0 && 'lg:border-l'
                )}
              >
                <div className="flex items-center gap-1.5">
                  <BankLogo bankId={bank.id} />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button type="button" className="ml-auto text-muted-foreground/60 hover:text-foreground transition-colors"
                        aria-label={`Qué es el saldo de ${bank.name}`}>
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-[240px] text-xs leading-snug">
                      Saldo real en tu cuenta de {bank.name}: el dinero que tienes ahí ahora. No es tu presupuesto del mes (eso es el "Dinero libre").
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className={cn('mt-3 text-xl font-semibold font-mono tracking-tight', bank.amount < 0 ? 'text-expense' : 'text-foreground')}>
                  {formatCurrency(bank.amount)}
                </p>
                {annual && bank.amount > 0 ? (
                  <p className="mt-1 text-xs text-muted-foreground font-mono">
                    ~{formatCurrency((bank.amount * annual) / 12)}/mes de interés
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="flex items-baseline justify-between px-5 py-3 border-t border-border text-sm">
          <span className="text-muted-foreground">Total en cuentas</span>
          <span className="font-semibold text-foreground font-mono">{formatCurrency(total)}</span>
        </div>
      </div>
    </TooltipProvider>
  );
};
