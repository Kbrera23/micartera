import { MesHero } from '@/components/dashboard/MesHero';
import { UpcomingLargePayments } from '@/components/dashboard/UpcomingLargePayments';
import { InternalChargesReminder } from '@/components/dashboard/InternalChargesReminder';
import { PendingImportCard } from '@/components/dashboard/PendingImportCard';
import { MonthComparison } from '@/components/dashboard/MonthComparison';
import { CategoryDonut } from '@/components/dashboard/CategoryDonut';
import { NetWorthCard } from '@/components/dashboard/NetWorthCard';
import { BankSyncCard } from '@/components/dashboard/BankSyncCard';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { BankType, Expense, ExpenseFrequency, Category, MonthlySaving } from '@/hooks/useSupabaseFinances';

interface MinimalDashboardProps {
  userBanks: { bank: BankType; initial_balance: number }[];
  monthlyIncome: number;
  savingsGoal: number;
  totalFixedExpenses: number;
  reserveFund: number;
  dineroLibre: number;
  variableSpentThisMonth: number;
  ingresosNetosDelMes: number;
  savingsDelMes: number;
  totalSubscriptions: number;
  rent: number;
  totalPurchaseGoalQuotas: number;
  activeGoalsCount: number;
  trafficLightStatus: 'green' | 'yellow' | 'red';
  trafficLightMessage: string;
  quarterlyProvision: number;
  recurringExpenses: Expense[];
  oneTimeExpenses: Expense[];
  expenses: Expense[];
  categories: Category[];
  savingsByBank: Record<string, number>;
  monthlySavings: MonthlySaving[];
  paidProvision: number;
  onAddExpense: (name: string, amount: number, isRecurring: boolean, frequency: ExpenseFrequency, bank: BankType | null) => Promise<void>;
  onAddMonthlySaving: (year: number, month: number, bank: BankType, amount: number, note?: string | null) => Promise<void> | void;
  onRemoveMonthlySaving: (id: string) => Promise<void> | void;
  onUpdateProfile: (data: { monthly_income?: number; savings_goal?: number; rent?: number }) => Promise<void> | void;
  refetch: () => void;
}

export const MinimalDashboard = ({
  userBanks,
  monthlyIncome,
  savingsGoal,
  totalFixedExpenses,
  reserveFund,
  dineroLibre,
  variableSpentThisMonth,
  ingresosNetosDelMes,
  savingsDelMes,
  totalSubscriptions,
  rent,
  totalPurchaseGoalQuotas,
  activeGoalsCount,
  trafficLightStatus,
  trafficLightMessage,
  quarterlyProvision,
  recurringExpenses,
  oneTimeExpenses,
  expenses,
  categories,
  savingsByBank,
  monthlySavings,
  paidProvision,
  onAddExpense,
  onAddMonthlySaving,
  onRemoveMonthlySaving,
  onUpdateProfile,
  refetch,
}: MinimalDashboardProps) => {
  const hasRevolut = userBanks.some(b => b.bank === 'revolut');
  const navigate = useNavigate();

  const mes = new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-12 md:space-y-16">
      <div className="space-y-8">
        {/* Cabecera: el mes y el informe */}
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-base font-medium text-muted-foreground first-letter:uppercase">{mes}</h1>
          <button
            type="button"
            onClick={() => navigate('/informe')}
            className="flex items-center gap-2 h-9 px-3 rounded-md text-sm font-medium text-foreground hover:bg-secondary transition-colors"
          >
            <FileText className="w-4 h-4 text-muted-foreground" />
            Informe mensual
          </button>
        </div>

        {/* La cifra del mes */}
        <MesHero
          dineroLibre={dineroLibre}
          monthlyIncome={monthlyIncome}
          rent={rent}
          totalFixedExpenses={totalFixedExpenses}
          savingsDelMes={savingsDelMes}
          totalPurchaseGoalQuotas={totalPurchaseGoalQuotas}
          variableSpentThisMonth={variableSpentThisMonth}
          ingresosNetosDelMes={ingresosNetosDelMes}
        />

        {/* Banco y cosas pendientes (solo aparecen si hay algo) */}
        <div className="space-y-3">
          <BankSyncCard gastosRecurrentes={recurringExpenses} onImported={refetch} />
          <InternalChargesReminder refetch={refetch} />
          <PendingImportCard refetch={refetch} />
          <UpcomingLargePayments recurringExpenses={recurringExpenses} onAddExpense={onAddExpense} refetch={refetch} />
        </div>
      </div>

      {/* En qué se va y cómo va frente a lo habitual */}
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-14">
        <CategoryDonut expenses={expenses} categories={categories} />
        <MonthComparison expenses={expenses} categories={categories} />
      </div>

      {/* Patrimonio: saldo de cada cuenta y evolución */}
      <NetWorthCard userBanks={userBanks} savingsByBank={savingsByBank} />
    </div>
  );
};
