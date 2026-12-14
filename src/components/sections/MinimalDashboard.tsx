import { KPICards } from '@/components/dashboard/KPICards';
import { UpcomingLargePayments } from '@/components/dashboard/UpcomingLargePayments';
import { InternalChargesReminder } from '@/components/dashboard/InternalChargesReminder';
import { PendingImportCard } from '@/components/dashboard/PendingImportCard';
import { MonthlySummaryCard } from '@/components/dashboard/MonthlySummaryCard';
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-1">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Resumen</h1>
          <p className="text-sm text-muted-foreground mt-1 first-letter:uppercase">
            {new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/informe')}
          className="flex items-center gap-2 h-9 px-3 rounded-md border border-border bg-card text-sm font-medium text-foreground hover:bg-muted transition-colors"
        >
          <FileText className="w-4 h-4 text-muted-foreground" />
          Informe mensual
        </button>
      </div>

      {/* Banco: estado y movimientos por revisar (no aparece si no hay conexión) */}
      <BankSyncCard gastosRecurrentes={recurringExpenses} onImported={refetch} />

      {/* Las 4 cifras del mes */}
      <KPICards
        monthlyIncome={monthlyIncome}
        totalFixedExpenses={totalFixedExpenses}
        rent={rent}
        savingsGoal={savingsGoal}
        reserveFund={reserveFund}
        dineroLibre={dineroLibre}
        totalPurchaseGoalQuotas={totalPurchaseGoalQuotas}
        activeGoalsCount={activeGoalsCount}
        trafficLightStatus={trafficLightStatus}
        trafficLightMessage={trafficLightMessage}
      />

      {/* Cosas pendientes de confirmar (solo aparecen si hay algo) */}
      <InternalChargesReminder refetch={refetch} />
      <PendingImportCard refetch={refetch} />
      <UpcomingLargePayments recurringExpenses={recurringExpenses} onAddExpense={onAddExpense} refetch={refetch} />

      {/* El mes: resumen + gasto por categoría, y cómo va frente a lo habitual */}
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <MonthlySummaryCard expenses={expenses} categories={categories} />
        <CategoryDonut expenses={expenses} categories={categories} />
      </div>
      <MonthComparison expenses={expenses} categories={categories} />

      {/* Patrimonio: saldo de cada cuenta + evolución */}
      <NetWorthCard userBanks={userBanks} savingsByBank={savingsByBank} />
    </div>
  );
};
