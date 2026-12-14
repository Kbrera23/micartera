import { MinimalBankCards } from '@/components/dashboard/MinimalBankCards';
import { KPICards } from '@/components/dashboard/KPICards';
import { UpcomingLargePayments } from '@/components/dashboard/UpcomingLargePayments';
import { InternalChargesReminder } from '@/components/dashboard/InternalChargesReminder';
import { FixedExpensesOverview } from '@/components/dashboard/FixedExpensesOverview';
import { PendingImportCard } from '@/components/dashboard/PendingImportCard';
import { MonthlySummaryCard } from '@/components/dashboard/MonthlySummaryCard';
import { MonthComparison } from '@/components/dashboard/MonthComparison';
import { CategoryDonut } from '@/components/dashboard/CategoryDonut';
import { EditMonthlyFinances } from '@/components/dashboard/EditMonthlyFinances';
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

      {/* Banco conectado: estado y movimientos nuevos (no aparece si no hay conexión) */}
      <BankSyncCard gastosRecurrentes={recurringExpenses} onImported={refetch} />

      {/* 4 KPI Pillars */}
      <div>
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
      </div>
      {/* Mes en curso + gasto por categoría */}
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <MonthlySummaryCard expenses={expenses} categories={categories} />
        <CategoryDonut expenses={expenses} categories={categories} />
      </div>

      {/* Comparativa del mes (vs media / mes anterior, por categorías) */}
      <div>
        <MonthComparison expenses={expenses} categories={categories} />
      </div>

      {/* Bank Cards Header */}
      <div>
        <MinimalBankCards
          userBanks={userBanks}
          monthlyIncome={monthlyIncome}
          savingsGoal={savingsGoal}
          totalSubscriptions={totalSubscriptions}
          reserveFund={paidProvision}
          rent={rent}
          savingsByBank={savingsByBank}
        />
      </div>

      {/* Patrimonio en el tiempo */}
      <div>
        <NetWorthCard userBanks={userBanks} savingsByBank={savingsByBank} />
      </div>

      {/* Editar finanzas del mes */}
      <div>
        <EditMonthlyFinances
          monthlyIncome={monthlyIncome}
          savingsGoal={savingsGoal}
          rent={rent}
          onUpdateProfile={onUpdateProfile}
        />
      </div>



      {/* Pending bank import */}
      <div>
        <PendingImportCard refetch={refetch} />
      </div>

      {/* Cargos internos a confirmar (Netflix/Digi en ING, entrenador en Revolut) */}
      <div>
        <InternalChargesReminder refetch={refetch} />
      </div>

      {/* Vista informativa de gastos fijos */}
      <div>
        <FixedExpensesOverview rent={rent} recurringExpenses={recurringExpenses} />
      </div>

      {/* Upcoming large payments */}
      <div>
        <UpcomingLargePayments recurringExpenses={recurringExpenses} onAddExpense={onAddExpense} refetch={refetch} />
      </div>

    </div>
  );
};
