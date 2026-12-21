import { MesHero } from '@/components/dashboard/MesHero';
import { RepartoDelMes } from '@/components/dashboard/RepartoDelMes';
import { useBancoDelMes } from '@/hooks/useBancoDelMes';
import { UpcomingLargePayments } from '@/components/dashboard/UpcomingLargePayments';
import { InternalChargesReminder } from '@/components/dashboard/InternalChargesReminder';
import { PendingImportCard } from '@/components/dashboard/PendingImportCard';
import { CategoriasDelMes } from '@/components/dashboard/CategoriasDelMes';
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

  const banco = useBancoDelMes();
  const hoy = new Date();
  const mes = hoy.toLocaleDateString('es-ES', { month: 'long' });
  const diasMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const quedanDias = diasMes - hoy.getDate() + 1;
  const diaSemana = hoy.toLocaleDateString('es-ES', { weekday: 'long' });

  return (
    <div className="space-y-12 lg:space-y-14">
      <div className="space-y-8">
        {/* Cabecera: el mes y el día */}
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[15px] font-semibold first-letter:uppercase">{mes}</p>
          <p className="text-sm text-muted-foreground">
            <span className="first-letter:uppercase inline-block">{diaSemana}</span> {hoy.getDate()},{' '}
            {quedanDias === 1 ? 'último día' : `quedan ${quedanDias} días`}
          </p>
        </div>

        {/* Cuánto puedes gastar hoy y el mes en barras */}
        <MesHero
          dineroLibre={dineroLibre}
          variableSpentThisMonth={variableSpentThisMonth}
          ingresosNetosDelMes={ingresosNetosDelMes}
          expenses={expenses}
          categories={categories}
          banco={banco}
        />

        {/* Banco y cosas pendientes (solo aparecen si hay algo) */}
        <div className="space-y-3">
          <BankSyncCard gastosRecurrentes={recurringExpenses} onImported={refetch} />
          <InternalChargesReminder refetch={refetch} />
          <PendingImportCard refetch={refetch} />
          <UpcomingLargePayments recurringExpenses={recurringExpenses} onAddExpense={onAddExpense} refetch={refetch} />
        </div>
      </div>

      <div className="grid gap-12 lg:grid-cols-3 lg:gap-12">
        <div className="space-y-5">
          <RepartoDelMes
            monthlyIncome={monthlyIncome}
            rent={rent}
            totalFixedExpenses={totalFixedExpenses}
            savingsDelMes={savingsDelMes}
            totalPurchaseGoalQuotas={totalPurchaseGoalQuotas}
            variableSpentThisMonth={variableSpentThisMonth}
            ingresosNetosDelMes={ingresosNetosDelMes}
            dineroLibre={dineroLibre}
            recurringExpenses={recurringExpenses}
            banco={banco}
          />
          <button
            type="button"
            onClick={() => navigate('/informe')}
            className="flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline"
          >
            <FileText className="h-4 w-4 text-muted-foreground" />
            Ver el informe del mes
          </button>
        </div>

        {/* En qué se va, y cada categoría frente a tu media */}
        <CategoriasDelMes expenses={expenses} categories={categories} />

        {/* Patrimonio: saldo de cada cuenta y evolución */}
        <NetWorthCard userBanks={userBanks} savingsByBank={savingsByBank} />
      </div>
    </div>
  );
};
