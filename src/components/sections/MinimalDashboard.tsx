import { SaldoDelMes } from '@/components/dashboard/SaldoDelMes';
import { MesEnDias } from '@/components/dashboard/MesEnDias';
import { GastoPorCategoria } from '@/components/dashboard/GastoPorCategoria';
import { useBancosConectados } from '@/hooks/useBancosConectados';
import { calcularFlujoMes } from '@/lib/flujoMes';
import { useMemo } from 'react';
import { useBancoDelMes } from '@/hooks/useBancoDelMes';
import { UpcomingLargePayments } from '@/components/dashboard/UpcomingLargePayments';
import { InternalChargesReminder } from '@/components/dashboard/InternalChargesReminder';
import { PendingImportCard } from '@/components/dashboard/PendingImportCard';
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
  const conectados = useBancosConectados();
  const hoy = useMemo(() => new Date(), []);
  const mes = hoy.toLocaleDateString('es-ES', { month: 'long' });
  const diasMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const quedanDias = diasMes - hoy.getDate() + 1;
  const diaSemana = hoy.toLocaleDateString('es-ES', { weekday: 'long' });

  // El mes según el banco: lo que entra, lo que sale y en qué categoría
  const flujo = useMemo(() => {
    const nombreCat = new Map(categories.map(c => [c.id, c.name]));
    const categoriaPorMovimiento = new Map<string, string>();
    for (const e of expenses) {
      if (e.bank_transaction_id && e.category_id && nombreCat.has(e.category_id)) {
        categoriaPorMovimiento.set(e.bank_transaction_id, nombreCat.get(e.category_id)!);
      }
    }
    const fijos = recurringExpenses.map(e => ({
      name: e.name,
      amount: Number(e.amount || 0),
      categoria: e.category_id ? nombreCat.get(e.category_id) ?? null : null,
    }));
    return calcularFlujoMes(banco.movimientos, { hoy, categoriaPorMovimiento, fijos, traspasos: banco.traspasos });
  }, [banco.movimientos, banco.traspasos, expenses, categories, recurringExpenses, hoy]);

  // Saldo: tus cuentas del día a día conectadas al banco
  const cuentas = useMemo(
    () => userBanks
      .filter(b => conectados.includes(b.bank))
      .map(b => ({ banco: b.bank, saldo: Number(b.initial_balance || 0) }))
      .sort((a, b) => b.saldo - a.saldo),
    [userBanks, conectados],
  );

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

        {/* Saldo y cómo va el mes */}
        <SaldoDelMes cuentas={cuentas} flujo={flujo} nombreMes={mes} />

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
          <MesEnDias porDia={flujo.porDia} hoy={hoy.getDate()} nombreMes={mes} />
          <button
            type="button"
            onClick={() => navigate('/informe')}
            className="flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline"
          >
            <FileText className="h-4 w-4 text-muted-foreground" />
            Ver el informe del mes
          </button>
        </div>

        {/* En qué se va: todo lo que sale, por categoría */}
        <GastoPorCategoria flujo={flujo} />

        {/* Patrimonio: saldo de cada cuenta y evolución */}
        <NetWorthCard userBanks={userBanks} savingsByBank={savingsByBank} />
      </div>
    </div>
  );
};
