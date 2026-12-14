// GoalCreationModal.tsx
// Modal mejorado para crear objetivos con opción fecha/cuota y calendario moderno

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Calendar, Euro, TrendingUp, DollarSign } from 'lucide-react';
import { ModernCalendar } from './ModernCalendar';
import { estimarObjetivo } from '@/lib/goalEstimation';
import { formatCurrencyCompact } from '@/lib/currency';

interface GoalCreationModalProps {
  show: boolean;
  onClose: () => void;
  onSubmit: (name: string, targetAmount: number, targetDate: Date) => void;
  dineroLibre: number;
  ahorroMensual?: number;
  mesesData?: number;
}

type CalculationMode = 'date' | 'quota';

export const GoalCreationModal = ({ 
  show, 
  onClose, 
  onSubmit,
  dineroLibre,
  ahorroMensual = 0,
  mesesData = 0
}: GoalCreationModalProps) => {
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [calculationMode, setCalculationMode] = useState<CalculationMode>('date');
  
  // Para modo fecha (ahora es Date | null)
  const [targetDate, setTargetDate] = useState<Date | null>(null);
  
  // Para modo cuota
  const [monthlyQuota, setMonthlyQuota] = useState('');

  if (!show) return null;

  // Calcular meses basado en fecha seleccionada
  const getMonthsFromDate = (date: Date | null): number => {
    if (!date) return 0;
    const now = new Date();
    const months = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30));
    return Math.max(1, months);
  };

  // Calcular fecha basada en cuota mensual
  const getDateFromQuota = (amount: number, quota: number): Date => {
    if (!quota || quota <= 0) return new Date();
    const months = Math.ceil(amount / quota);
    const date = new Date();
    date.setMonth(date.getMonth() + months);
    return date;
  };

  // Cuota mensual calculada
  const calculatedQuota = calculationMode === 'date' && targetAmount && targetDate
    ? parseFloat(targetAmount) / getMonthsFromDate(targetDate)
    : parseFloat(monthlyQuota) || 0;

  // Fecha calculada
  const calculatedDate = calculationMode === 'quota' && targetAmount && monthlyQuota
    ? getDateFromQuota(parseFloat(targetAmount), parseFloat(monthlyQuota))
    : targetDate;

  // Meses calculados
  const monthsNeeded = calculationMode === 'date'
    ? getMonthsFromDate(targetDate)
    : targetAmount && monthlyQuota 
      ? Math.ceil(parseFloat(targetAmount) / parseFloat(monthlyQuota))
      : 0;

  // Estimación según el ritmo de ahorro real del usuario
  const amountNum = parseFloat(targetAmount);
  const showRitmoReal = Number.isFinite(amountNum) && amountNum > 0;
  const estRitmo = showRitmoReal
    ? estimarObjetivo(amountNum, 0, ahorroMensual, mesesData)
    : null;
  const fechaEstimadaRitmo =
    estRitmo && estRitmo.mesesNecesarios && estRitmo.mesesNecesarios > 0
      ? new Date(new Date().setMonth(new Date().getMonth() + estRitmo.mesesNecesarios))
      : null;

  const handleSubmit = () => {
    if (!name?.trim() || !targetAmount) {
      alert('⚠️ Por favor completa el nombre y monto');
      return;
    }

    const amount = parseFloat(targetAmount);
    if (amount <= 0) {
      alert('⚠️ El monto debe ser mayor a 0');
      return;
    }

    let finalDate: Date;

    if (calculationMode === 'date') {
      if (!targetDate) {
        alert('⚠️ Por favor selecciona una fecha');
        return;
      }
      finalDate = targetDate;
      if (finalDate <= new Date()) {
        alert('⚠️ La fecha debe ser futura');
        return;
      }
    } else {
      if (!monthlyQuota || parseFloat(monthlyQuota) <= 0) {
        alert('⚠️ La cuota mensual debe ser mayor a 0');
        return;
      }
      finalDate = getDateFromQuota(amount, parseFloat(monthlyQuota));
    }

    onSubmit(name, amount, finalDate);
    
    // Reset
    setName('');
    setTargetAmount('');
    setTargetDate(null);
    setMonthlyQuota('');
    setCalculationMode('date');
    onClose();
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('es-ES', { 
      year: 'numeric', 
      month: 'long',
      day: 'numeric'
    }).format(date);
  };

  // Obtener fecha mínima (mañana)
  const getMinDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  return createPortal(
    <div className="fixed inset-0 bg-zinc-950/30 backdrop-blur-sm flex items-start justify-center z-50 p-4 py-8 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-card rounded-xl shadow-2xl max-w-3xl w-full my-auto flex flex-col animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-3 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-muted rounded-lg">
              <TrendingUp className="w-6 h-6 text-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground">
              Nuevo Objetivo
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Body - Con scroll */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,0.86fr)] gap-3 p-3 flex-1">
          {/* Columna izquierda */}
          <div className="space-y-3">
          {/* Nombre del objetivo */}
          <div>
            <label className="block text-sm font-semibold text-foreground/80 mb-2">
              ¿Qué quieres conseguir?
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Viaje a Japón, MacBook Pro, Coche..."
              className="w-full px-4 py-3 border-2 border-border rounded-xl focus:ring-2 focus:ring-foreground/20 focus:border-transparent transition-all text-foreground placeholder:text-muted-foreground"
            />
          </div>

          {/* Monto objetivo */}
          <div>
            <label className="block text-sm font-semibold text-foreground/80 mb-2">
              ¿Cuánto necesitas?
            </label>
            <div className="relative">
              <input
                type="number"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="0"
                className="w-full px-4 py-3 pr-12 border-2 border-border rounded-xl focus:ring-2 focus:ring-foreground/20 focus:border-transparent transition-all text-foreground"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                €
              </span>
            </div>
          </div>

          {/* Estimación según el ritmo real de ahorro */}
          {showRitmoReal && estRitmo && (
            <div className="bg-green-50 border-2 border-green-200 rounded-xl p-3">
              <h4 className="font-semibold text-green-800 text-sm mb-1">
                Según tu ritmo real
              </h4>
              {ahorroMensual > 0 ? (
                <p className="text-sm text-green-900">
                  Por tus últimos {mesesData} meses, ahorras de media{' '}
                  {formatCurrencyCompact(ahorroMensual)}/mes. A ese ritmo,{' '}
                  {formatCurrencyCompact(amountNum)} te llevarían{' '}
                  {estRitmo.mesesNecesarios}{' '}
                  {estRitmo.mesesNecesarios === 1 ? 'mes' : 'meses'}
                  {fechaEstimadaRitmo ? ` (sobre ${formatDate(fechaEstimadaRitmo)})` : ''}.
                </p>
              ) : (
                <p className="text-sm text-green-900">
                  Ahora mismo tu gasto medio iguala o supera tus ingresos, así que a este
                  ritmo no estarías ahorrando para esto. Tendrías que recortar gasto.
                </p>
              )}
              {estRitmo.pocosData && (
                <p className="text-xs text-amber-700 mt-2">
                  Estimación provisional: hay pocos meses de datos.
                </p>
              )}
            </div>
          )}

          {/* Toggle: Fecha vs Cuota */}
          <div>
            <label className="block text-sm font-semibold text-foreground/80 mb-3">
              ¿Cómo quieres calcularlo?
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-muted rounded-xl">
              <button
                onClick={() => setCalculationMode('date')}
                className={`px-4 py-2.5 rounded-lg font-medium text-sm transition-all ${
                  calculationMode === 'date'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Calendar className="w-4 h-4 inline mr-2" />
                Por fecha
              </button>
              <button
                onClick={() => setCalculationMode('quota')}
                className={`px-4 py-2.5 rounded-lg font-medium text-sm transition-all ${
                  calculationMode === 'quota'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Euro className="w-4 h-4 inline mr-2" />
                Por cuota
              </button>
            </div>
          </div>
          </div>

          {/* Columna derecha */}
          <div className="space-y-3">
          {/* Modo FECHA */}
          {calculationMode === 'date' && (
            <div>
              <label className="block text-sm font-semibold text-foreground/80 mb-3">
                ¿Para cuándo lo necesitas?
              </label>
              <ModernCalendar
                selectedDate={targetDate}
                onSelectDate={setTargetDate}
                minDate={new Date()}
              />
            </div>
          )}

          {/* Modo CUOTA */}
          {calculationMode === 'quota' && (
            <div>
              <label className="block text-sm font-semibold text-foreground/80 mb-2">
                ¿Cuánto puedes ahorrar al mes?
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={monthlyQuota}
                  onChange={(e) => setMonthlyQuota(e.target.value)}
                  placeholder="0"
                  max={dineroLibre}
                  className="w-full px-4 py-3 pr-16 border-2 border-border rounded-xl focus:ring-2 focus:ring-foreground/20 focus:border-transparent transition-all text-foreground"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                  € / mes
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Tienes {dineroLibre.toFixed(0)}€ disponibles al mes
              </p>
            </div>
          )}

          {/* Preview de cálculos */}
          {targetAmount && ((calculationMode === 'date' && targetDate) || (calculationMode === 'quota' && monthlyQuota)) && (
            <div className="bg-muted rounded-lg p-3 border border-border">
              <div className="flex items-center gap-2 mb-1">
                <DollarSign className="w-4 h-4 text-foreground" />
                <h4 className="font-semibold text-foreground text-sm">Resumen</h4>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Cuota mensual</div>
                  <div className="text-lg font-semibold text-foreground">
                    {calculatedQuota.toFixed(0)}€
                  </div>
                  <div className="text-xs text-muted-foreground">por mes</div>
                </div>
                
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Duración</div>
                  <div className="text-lg font-semibold text-foreground">
                    {monthsNeeded}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {monthsNeeded === 1 ? 'mes' : 'meses'}
                  </div>
                </div>
              </div>

              {calculatedDate && (
                <div className="mt-2 pt-2 border-t border-border">
                  <div className="text-xs text-muted-foreground mb-1">Fecha estimada</div>
                  <div className="text-sm font-semibold text-foreground">
                    📅 {formatDate(calculatedDate)}
                  </div>
                </div>
              )}

              {/* Advertencia si excede dinero libre */}
              {calculatedQuota > dineroLibre && (
                <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-xs text-yellow-800">
                    ⚠️ La cuota excede tu dinero libre
                  </p>
                </div>
              )}
            </div>
          )}
          </div>
        </div>

        {/* Footer - Fijo abajo */}
        <div className="flex gap-3 p-3 border-t border-border bg-muted rounded-b-2xl flex-shrink-0">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 bg-card border-2 border-border hover:bg-muted text-foreground/80 rounded-xl font-semibold transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            className="flex-1 px-4 py-2.5 bg-foreground hover:bg-foreground/90 text-white rounded-xl font-semibold transition-all"
          >
            Crear Objetivo
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};