import { formatCurrency, formatCurrencyCompact } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { Wallet, Receipt, PiggyBank, AlertTriangle, CheckCircle, TrendingUp, Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface KPICardsProps {
  monthlyIncome: number;
  totalFixedExpenses: number;
  rent: number;
  savingsGoal: number;
  reserveFund: number;
  dineroLibre: number;
  totalPurchaseGoalQuotas: number;
  activeGoalsCount: number;
  trafficLightStatus: 'green' | 'yellow' | 'red';
  trafficLightMessage: string;
}

export const KPICards = ({
  monthlyIncome,
  totalFixedExpenses,
  rent,
  savingsGoal,
  reserveFund,
  dineroLibre,
  totalPurchaseGoalQuotas,
  activeGoalsCount,
  trafficLightStatus,
  trafficLightMessage
}: KPICardsProps) => {
  const totalGastosFijos = rent + totalFixedExpenses;
  const totalProvision = savingsGoal + reserveFund + totalPurchaseGoalQuotas;

  const getTrafficLightColors = () => {
    switch (trafficLightStatus) {
      case 'green':
        return { dotClass: 'bg-income', valueClass: 'text-income', icon: CheckCircle };
      case 'yellow':
        return { dotClass: 'bg-amber-500', valueClass: 'text-amber-700', icon: TrendingUp };
      case 'red':
        return { dotClass: 'bg-destructive', valueClass: 'text-destructive', icon: AlertTriangle };
    }
  };

  const trafficColors = getTrafficLightColors();
  const TrafficIcon = trafficColors.icon;

  const kpis = [
    {
      label: 'Nómina',
      value: monthlyIncome,
      icon: Wallet,
      dotClass: 'bg-income',
      valueClass: 'text-income',
      subtitle: null,
    },
    {
      label: 'Gastos fijos',
      value: totalGastosFijos,
      icon: Receipt,
      dotClass: 'bg-expense',
      valueClass: 'text-expense',
      subtitle: rent > 0 ? `Alquiler: ${formatCurrencyCompact(rent)}` : null,
    },
    {
      label: 'Provisión ahorro',
      value: totalProvision,
      icon: PiggyBank,
      dotClass: 'bg-recurring',
      valueClass: 'text-foreground',
      subtitle: activeGoalsCount > 0
        ? `${activeGoalsCount} ${activeGoalsCount === 1 ? 'objetivo' : 'objetivos'}: ${formatCurrencyCompact(totalPurchaseGoalQuotas)}`
        : reserveFund > 0
          ? `Reserva: ${formatCurrencyCompact(reserveFund)}`
          : null,
    },
    {
      label: 'Dinero libre',
      value: dineroLibre,
      icon: TrafficIcon,
      dotClass: trafficColors.dotClass,
      valueClass: trafficColors.valueClass,
      highlight: true,
      subtitle: trafficLightMessage,
      info: 'Tu margen de gasto de este mes: nómina − alquiler − fijos − lo ya gastado − lo transferido. No es el saldo del banco (ese incluye dinero de meses anteriores).',
    },
  ];

  return (
    <TooltipProvider delayDuration={100}>
      <div className="glass-card rounded-xl grid grid-cols-2 sm:grid-cols-4">
        {kpis.map((kpi, idx) => (
          <div
            key={kpi.label}
            className={cn(
              'p-5 border-border',
              idx % 2 === 1 && 'border-l',
              idx >= 2 && 'border-t sm:border-t-0',
              idx > 0 && 'sm:border-l'
            )}
          >
            <div className="flex items-center gap-1.5">
              <p className={cn('text-xs', kpi.highlight ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                {kpi.label}
              </p>
              {kpi.info && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" className="ml-auto text-muted-foreground/60 hover:text-foreground transition-colors" aria-label="Qué es Dinero libre">
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-[240px] text-xs leading-snug">
                    {kpi.info}
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
            <p className={cn('mt-2 text-xl sm:text-2xl font-semibold tracking-tight font-mono', kpi.valueClass)}>
              {formatCurrency(kpi.value)}
            </p>
            {kpi.subtitle && (
              <p className="text-[11px] mt-1 leading-snug text-muted-foreground">
                {kpi.subtitle}
              </p>
            )}
          </div>
        ))}
      </div>
    </TooltipProvider>
  );
};
