import { useState, useMemo, useEffect } from 'react';
import { Plus, Target, Play, Pause, Trash2, Calendar, TrendingUp, PiggyBank, AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatCurrencyCompact } from '@/lib/currency';
import { Cifra } from '@/components/Cifra';
import { cn } from '@/lib/utils';
import { PurchaseGoal } from '@/hooks/useSupabaseFinances';
import { GoalCreationModal } from '@/components/GoalCreationModal';
import { supabase } from '@/integrations/supabase/client';
import { gastoMedioMensual, estimarObjetivo } from '@/lib/goalEstimation';

interface GoalsSectionProps {
  goals: PurchaseGoal[];
  totalActiveQuotas: number;
  dineroLibre: number;
  hasInsufficientFunds: boolean;
  onAddGoal: (name: string, targetAmount: number, targetDate: Date) => void;
  onRemoveGoal: (id: string) => void;
  onToggleGoalStatus: (goalId: string, newStatus: 'active' | 'pending') => void;
}

const calculateMonthsRemaining = (targetDate: string): number => {
  const now = new Date();
  const target = new Date(targetDate);
  const months = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth());
  return Math.max(1, months);
};

interface GoalCardProps {
  goal: PurchaseGoal;
  onToggleGoalStatus: (goalId: string, newStatus: 'active' | 'pending') => void;
  onRemoveGoal: (id: string) => void;
  ahorro: number;
  mesesData: number;
}

const GoalCard = ({ goal, onToggleGoalStatus, onRemoveGoal, ahorro, mesesData }: GoalCardProps) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = setTimeout(() => setConfirmDelete(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmDelete]);

  const progressPct = Math.min(100, (goal.current_amount / goal.target_amount) * 100);
  const daysLeft = Math.ceil(
    (new Date(goal.target_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
  );
  const monthsLeft = Math.ceil(daysLeft / 30);
  const isActive = goal.status === 'active';
  const isCompleted = progressPct >= 100;
  const isUrgent = monthsLeft <= 1 && !isCompleted;
  const remaining = goal.target_amount - goal.current_amount;
  const monthlyQuota = remaining > 0 ? remaining / calculateMonthsRemaining(goal.target_date) : 0;

  return (
    <div className={cn(
      "relative rounded-xl p-5 sm:p-6 transition-colors",
      isCompleted
        ? "bg-income-light"
        : isActive
        ? "hoja"
        : "hoja opacity-70"
    )}>

      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0 mr-3">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="text-lg font-semibold tracking-tight text-foreground truncate">{goal.name}</h3>
            {!isActive && !isCompleted && (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium shrink-0 bg-secondary text-muted-foreground">Pausada</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="w-3 h-3" />
            {isCompleted ? (
              <span className="text-income font-medium">Meta alcanzada</span>
            ) : isUrgent ? (
              <span className="text-amber-700 font-medium">¡Faltan {daysLeft} días!</span>
            ) : (
              <span>Faltan {monthsLeft} {monthsLeft === 1 ? 'mes' : 'meses'}</span>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className={cn(
            "cifra-media text-[28px]",
            isCompleted ? "text-income" : "text-foreground"
          )}>
            {formatCurrencyCompact(goal.current_amount)}
          </p>
          <p className="text-xs text-muted-foreground">de {formatCurrencyCompact(goal.target_amount)}</p>
        </div>
      </div>

      {/* Progress bar mejorada */}
      <div className="space-y-1.5 mb-4">
        <div className="relative h-2 bg-secondary rounded-full overflow-hidden">
          {/* Fondo animado */}
          <div
            className={cn(
              "absolute inset-0 rounded-full transition-all duration-1000 ease-out",
              isCompleted
                ? "bg-income"
                : "bg-foreground"
            )}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-xs">
          <span className={cn(
            "font-semibold",
            isCompleted ? "text-income" : "text-primary"
          )}>
            {progressPct.toFixed(0)}%
          </span>
          {!isCompleted && (
            <span className="text-muted-foreground flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              {formatCurrencyCompact(monthlyQuota)} al mes, faltan {formatCurrencyCompact(remaining)}
            </span>
          )}
        </div>
      </div>


      {/* Estimación real */}
      {!isCompleted && (
        <div className="mb-3 border-t border-border pt-3 space-y-1">
          <div className="flex items-center gap-2">
            {(() => {
              const est = estimarObjetivo(goal.target_amount, goal.current_amount, ahorro, mesesData);
              return est.alcanzable ? (
                <PiggyBank className="h-4 w-4 text-muted-foreground" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-700" />
              );
            })()}
            <span className="text-sm font-medium text-foreground">Estimación real</span>
          </div>
          {(() => {
            const est = estimarObjetivo(goal.target_amount, goal.current_amount, ahorro, mesesData);
            if (est.faltante === 0) {
              return <p className="text-xs text-muted-foreground">Ya has alcanzado este objetivo.</p>;
            }
            if (est.alcanzable) {
              return (
                <p className="text-xs text-muted-foreground">
                  A tu ritmo de ahorro ({formatCurrencyCompact(est.ahorroMensual)}/mes), lo alcanzas en{' '}
                  <span className="font-semibold text-foreground">{est.mesesNecesarios}</span>{' '}
                  {est.mesesNecesarios === 1 ? 'mes' : 'meses'}.
                </p>
              );
            }
            return (
              <p className="text-xs text-amber-700">
                Con tu ahorro actual no llegarías a este objetivo. Revisa gastos o ingresos.
              </p>
            );
          })()}
          {(() => {
            const est = estimarObjetivo(goal.target_amount, goal.current_amount, ahorro, mesesData);
            return est.pocosData ? (
              <p className="text-[11px] text-muted-foreground">
                Estimación provisional (pocos meses de datos)
              </p>
            ) : null;
          })()}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        {isActive ? (
          <Button variant="ghost" size="sm" className="h-8 text-xs -ml-2" onClick={() => onToggleGoalStatus(goal.id, 'pending')}>
            <Pause className="w-3 h-3 mr-1.5" />Pausar
          </Button>
        ) : (
          <Button variant="default" size="sm" className="h-8 text-xs" onClick={() => onToggleGoalStatus(goal.id, 'active')}>
            <Play className="w-3 h-3 mr-1.5" />Activar
          </Button>
        )}

        <span className="flex-1" />
        {confirmDelete ? (
          <div className="flex items-center gap-1.5 animate-fade-in">
            <span className="text-xs text-muted-foreground">¿Eliminar?</span>
            <Button variant="destructive" size="sm" className="h-7 px-2 text-xs rounded-lg"
              onClick={() => { onRemoveGoal(goal.id); setConfirmDelete(false); }}>
              Sí
            </Button>
            <Button variant="outline" size="sm" className="h-7 px-2 text-xs rounded-lg"
              onClick={() => setConfirmDelete(false)}>
              No
            </Button>
          </div>
        ) : (
          <Button variant="ghost" size="sm"
            className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl"
            onClick={() => setConfirmDelete(true)}>
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
};

export const GoalsSection = ({
  goals,
  totalActiveQuotas,
  dineroLibre,
  hasInsufficientFunds,
  onAddGoal,
  onRemoveGoal,
  onToggleGoalStatus
}: GoalsSectionProps) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [ahorro, setAhorro] = useState(0);
  const [mesesData, setMesesData] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id;
      if (!userId) return;

      const [{ data: gastos }, { data: profile }, { data: ingresos }, { data: aportes }] = await Promise.all([
        supabase.from('expenses').select('amount, created_at').eq('user_id', userId),
        supabase.from('profiles').select('monthly_income').eq('user_id', userId).maybeSingle(),
        supabase.from('incomes').select('amount, fecha').eq('user_id', userId),
        supabase.from('savings_log').select('cantidad, mes, anio').eq('user_id', userId),
      ]);
      if (cancelled) return;

      const medio = gastoMedioMensual(
        (gastos || []).map((g) => ({ amount: Number(g.amount), created_at: g.created_at }))
      );

      // Ingreso medio mensual REAL (nómina + Bizums/ingresos recibidos), para que
      // los gastos que adelantas y luego te devuelven por Bizum se compensen.
      // Si aún no hay ingresos registrados, se usa la nómina del perfil como respaldo.
      const ingresoPorMes = new Map<string, number>();
      for (const r of ingresos || []) {
        const mes = String(r.fecha || '').slice(0, 7); // AAAA-MM
        if (!mes) continue;
        ingresoPorMes.set(mes, (ingresoPorMes.get(mes) || 0) + Number(r.amount || 0));
      }
      const ingresoMedio = ingresoPorMes.size
        ? Array.from(ingresoPorMes.values()).reduce((s, v) => s + v, 0) / ingresoPorMes.size
        : Number(profile?.monthly_income || 0);

      // Lo que sueles apartar cada mes a otras cuentas (provisiones/transferencias).
      const apartadoPorMes = new Map<string, number>();
      for (const a of aportes || []) {
        const clave = `${a.anio}-${a.mes}`;
        apartadoPorMes.set(clave, (apartadoPorMes.get(clave) || 0) + Number(a.cantidad || 0));
      }
      const provisionMedia = apartadoPorMes.size
        ? Array.from(apartadoPorMes.values()).reduce((s, v) => s + v, 0) / apartadoPorMes.size
        : 0;

      setMesesData(medio.meses);
      setAhorro(ingresoMedio - medio.medio - provisionMedia);
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const activeGoals = useMemo(() => goals.filter(g => g.status === 'active'), [goals]);
  const pendingGoals = useMemo(() => goals.filter(g => g.status === 'pending'), [goals]);

  const totalActiveAmount = activeGoals.reduce((sum, g) => sum + g.target_amount, 0);
  const totalPendingAmount = pendingGoals.reduce((sum, g) => sum + g.target_amount, 0);

  return (
    <div className="space-y-10">
      {/* Cabecera: cuánto apartas al mes para tus metas */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-base font-medium text-muted-foreground">Metas</h1>
          <Button size="sm" className="h-9 gap-1.5" onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4" />
            Nueva meta
          </Button>
        </div>
        {goals.length > 0 && (
          <>
            <Cifra valor={totalActiveQuotas} className="mt-4 text-[60px] sm:text-[76px] text-foreground" />
            <p className="mt-3 text-[15px] text-muted-foreground">
              al mes para {activeGoals.length} {activeGoals.length === 1 ? 'meta activa' : 'metas activas'} ({formatCurrency(totalActiveAmount)} en total)
              {pendingGoals.length > 0 && `. ${pendingGoals.length} en pausa por ${formatCurrency(totalPendingAmount)}`}
            </p>
          </>
        )}
      </div>

      {/* Active Goals */}
      {activeGoals.length > 0 && (
        <div className="stagger-1">
          <h2 className="text-lg font-semibold tracking-tight text-foreground mb-4">En marcha</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {activeGoals.map(goal => (
              <GoalCard key={goal.id} goal={goal} onToggleGoalStatus={onToggleGoalStatus} onRemoveGoal={onRemoveGoal} ahorro={ahorro} mesesData={mesesData} />
            ))}
          </div>
        </div>
      )}

      {/* Pending Goals */}
      {pendingGoals.length > 0 && (
        <div className="stagger-2">
          <h2 className="text-lg font-semibold tracking-tight text-muted-foreground mb-4">En pausa</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pendingGoals.map(goal => (
              <GoalCard key={goal.id} goal={goal} onToggleGoalStatus={onToggleGoalStatus} onRemoveGoal={onRemoveGoal} ahorro={ahorro} mesesData={mesesData} />
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {goals.length === 0 && (
        <div className="border-y border-border py-14 text-center">
          <Target className="w-7 h-7 mx-auto mb-3 text-muted-foreground/60" />
          <h3 className="text-lg font-semibold text-foreground mb-1">Aún no tienes metas</h3>
          <p className="text-muted-foreground text-sm mb-5">Ponle nombre, cantidad y fecha, y la app calcula cuánto apartar cada mes.</p>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Crear meta
          </Button>
        </div>
      )}

      <GoalCreationModal
        show={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={onAddGoal}
        dineroLibre={dineroLibre}
        ahorroMensual={ahorro}
        mesesData={mesesData}
      />
    </div>
  );
};