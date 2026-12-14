import { useState, useEffect } from 'react';
import { ArrowLeft, Check, Building2, Bell, Wallet, ChevronDown, ChevronUp, ChevronRight, Link2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BankType, Expense } from '@/hooks/useSupabaseFinances';
import { BankExcelImporter } from '@/components/BankExcelImporter';
import { llamarBanco, nombreBanco, type ConexionBanco } from '@/lib/bankSync';
import { formatInputCurrency, parseInputCurrency, numberToInputCurrency } from '@/lib/currency';
import { NotificationSettings } from '@/components/NotificationSettings';
import { BankLogo } from '@/components/dashboard/MinimalBankCards';
import { InternalChargesManager } from '@/components/dashboard/InternalChargesManager';
import { cn } from '@/lib/utils';

interface SettingsSectionProps {
  monthlyIncome: number;
  savingsGoal: number;
  rent: number;
  userBanks: { bank: BankType; initial_balance: number }[];
  onUpdateProfile: (data: { monthly_income?: number; savings_goal?: number; rent?: number }) => void;
  onToggleBank: (bankId: BankType) => void;
  onUpdateBankBalance: (bankId: BankType, balance: number) => void;
  onBack: () => void;
  recurringExpenses?: Expense[];
  refetch?: () => void;
}

const BANK_LOGOS: Record<BankType, string> = {
  santander: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b8/Banco_Santander_Logotipo.svg/1200px-Banco_Santander_Logotipo.svg.png',
  lacaixa: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/CaixaBank%2C_S.A._logo.svg/1200px-CaixaBank%2C_S.A._logo.svg.png',
  ing: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e4/ING_Group_N.V._Logo.svg/1200px-ING_Group_N.V._Logo.svg.png',
  revolut: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Revolut_Logo.svg/1200px-Revolut_Logo.svg.png',
  bbva: '',
  traderepublic: '',
};

const BANKS: { id: BankType; name: string; color: string }[] = [
  { id: 'santander', name: 'Santander', color: 'bg-santander' },
  { id: 'lacaixa', name: 'La Caixa', color: 'bg-lacaixa' },
  { id: 'ing', name: 'ING', color: 'bg-ing' },
  { id: 'revolut', name: 'Revolut', color: 'bg-revolut' },
  { id: 'bbva', name: 'BBVA', color: 'bg-bbva' },
  { id: 'traderepublic', name: 'Trade Republic', color: 'bg-traderepublic' },
];

const cardStyle: React.CSSProperties = {
  background: 'hsl(var(--card))',
  backdropFilter: 'blur(40px)',
  WebkitBackdropFilter: 'blur(40px)',
  border: '1px solid hsl(var(--border))',
  boxShadow: 'none',
};

const inputStyle: React.CSSProperties = {
  background: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  color: 'white',
};

const FieldRow = ({
  label,
  value,
  onChange,
  onSave,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onSave: () => void;
}) => (
  <div className="flex items-center gap-3 py-3 border-b border-border last:border-0">
    <span className="text-sm text-muted-foreground w-40 shrink-0">{label}</span>
    <Input
      type="text"
      inputMode="decimal"
      value={value}
      onChange={(e) => onChange(formatInputCurrency(e.target.value))}
      className="h-10 rounded-xl text-sm font-semibold flex-1"
      style={inputStyle}
      onBlur={onSave}
      onKeyDown={(e) => e.key === 'Enter' && onSave()}
    />
    <Button
      size="sm"
      onClick={onSave}
      className="rounded-xl h-10 w-10 p-0 shrink-0"
      style={{
        background: 'hsl(var(--foreground))',
        color: 'white',
      }}
    >
      <Check className="w-4 h-4" />
    </Button>
  </div>
);

export const SettingsSection = ({
  monthlyIncome,
  savingsGoal,
  rent,
  userBanks,
  onUpdateProfile,
  onToggleBank,
  onUpdateBankBalance,
  onBack,
  recurringExpenses = [],
  refetch,
}: SettingsSectionProps) => {
  const navigate = useNavigate();
  const [income, setIncome] = useState('');
  const [savings, setSavings] = useState('');
  const [rentValue, setRentValue] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showFinanzas, setShowFinanzas] = useState(true);
  const [showBancos, setShowBancos] = useState(true);
  const [bankBalances, setBankBalances] = useState<Record<BankType, string>>({
    santander: '', lacaixa: '', ing: '', revolut: '', bbva: '', traderepublic: '',
  });

  useEffect(() => {
    setIncome(monthlyIncome > 0 ? numberToInputCurrency(monthlyIncome) : '');
    setSavings(savingsGoal > 0 ? numberToInputCurrency(savingsGoal) : '');
    setRentValue(rent > 0 ? numberToInputCurrency(rent) : '');
  }, [monthlyIncome, savingsGoal, rent]);

  useEffect(() => {
    const nb: Record<BankType, string> = { santander: '', lacaixa: '', ing: '', revolut: '', bbva: '', traderepublic: '' };
    userBanks.forEach((b) => {
      if (b.initial_balance > 0) nb[b.bank] = numberToInputCurrency(b.initial_balance);
    });
    setBankBalances(nb);
  }, [userBanks]);

  // Bancos conectados: su saldo lo pone la sincronización, no se edita a mano.
  const [conectados, setConectados] = useState<string[]>([]);
  useEffect(() => {
    llamarBanco<{ conexiones: ConexionBanco[] }>('status')
      .then(r => setConectados((r.conexiones || []).filter(c => c.status !== 'pending').map(c => c.bank)))
      .catch(() => setConectados([]));
  }, []);

  const parseValue = (v: string) => parseInputCurrency(v);
  const activeBankIds = userBanks.map((b) => b.bank);
  const manualBankIds = activeBankIds.filter((id) => !conectados.includes(id));

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="rounded-xl h-10 w-10 p-0"
          aria-label="Volver"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Configuración</h1>
          <p className="text-sm text-muted-foreground">Finanzas, bancos y notificaciones</p>
        </div>
      </div>

      {/* Finanzas */}
      <div className="rounded-xl overflow-hidden" style={cardStyle}>
        <button
          onClick={() => setShowFinanzas((v) => !v)}
          className="w-full flex items-center justify-between px-6 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: 'hsl(var(--muted))',
                boxShadow: 'none',
              }}
            >
              <Wallet className="w-4 h-4 text-foreground" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Finanzas</h2>
              <p className="text-xs text-muted-foreground">Ingresos y gastos fijos mensuales</p>
            </div>
          </div>
          {showFinanzas
            ? <ChevronUp className="w-5 h-5 text-muted-foreground" />
            : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
        </button>
        {showFinanzas && (
          <div className="px-6 pb-6 border-t border-border">
            <FieldRow label="Nómina mensual" value={income} onChange={setIncome} onSave={() => onUpdateProfile({ monthly_income: parseValue(income) })} />
            <FieldRow label="Ahorro mensual" value={savings} onChange={setSavings} onSave={() => onUpdateProfile({ savings_goal: parseValue(savings) })} />
            <FieldRow label="Alquiler / Hipoteca" value={rentValue} onChange={setRentValue} onSave={() => onUpdateProfile({ rent: parseValue(rentValue) })} />
          </div>
        )}
      </div>

      {/* Conexión bancaria (sincronización automática) */}
      <button
        onClick={() => navigate('/conectar-banco')}
        className="w-full rounded-xl flex items-center gap-3 px-6 py-4 text-left hover:border-foreground/20 transition-colors"
        style={cardStyle}
      >
        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-muted">
          <Link2 className="w-4 h-4 text-foreground" />
        </div>
        <div className="flex-1">
          <h2 className="text-base font-semibold">Conexión bancaria</h2>
          <p className="text-xs text-muted-foreground">Sincroniza tus movimientos automáticamente</p>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
      </button>

      {/* Bancos */}
      <div className="rounded-xl overflow-hidden" style={cardStyle}>
        <button
          onClick={() => setShowBancos((v) => !v)}
          className="w-full flex items-center justify-between px-6 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: 'hsl(var(--muted))',
                boxShadow: 'none',
              }}
            >
              <Building2 className="w-4 h-4 text-foreground" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Mis Bancos</h2>
              <p className="text-xs text-muted-foreground">Activa los bancos que utilizas</p>
            </div>
          </div>
          {showBancos
            ? <ChevronUp className="w-5 h-5 text-muted-foreground" />
            : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
        </button>
        {showBancos && (
          <div className="px-6 pb-6 pt-4 border-t border-border">
            <div className="flex gap-2 flex-wrap">
              {BANKS.map((bank) => {
                const isActive = activeBankIds.includes(bank.id);
                const logo = BANK_LOGOS[bank.id];
                return (
                  <button
                    key={bank.id}
                    onClick={() => onToggleBank(bank.id)}
                    aria-pressed={isActive}
                    className={cn(
                      'flex items-center gap-2 h-9 px-3 rounded-md border text-sm transition-colors',
                      isActive
                        ? 'border-foreground/70 bg-card'
                        : 'border-border bg-card opacity-50 hover:opacity-100'
                    )}
                  >
                    <BankLogo bankId={bank.id} />
                    {isActive && <Check className="w-3.5 h-3.5 text-foreground" />}
                  </button>
                );
              })}
            </div>

            {activeBankIds.length > 0 && (
              <div className="mt-5 pt-4 border-t border-border">
                <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider font-semibold">
                  Saldos a mano
                </p>
                {conectados.length > 0 && (
                  <p className="text-xs text-muted-foreground mb-2">
                    {conectados.map(nombreBanco).join(' y ')} se {conectados.length === 1 ? 'actualiza' : 'actualizan'} solo{conectados.length === 1 ? '' : 's'} desde el banco.
                  </p>
                )}
                {manualBankIds.length === 0 && (
                  <p className="text-xs text-muted-foreground">Todos tus bancos activos están conectados.</p>
                )}
                {BANKS.filter((b) => manualBankIds.includes(b.id)).map((bank) => {
                  const logo = BANK_LOGOS[bank.id];
                  return (
                    <div key={bank.id} className="flex items-center gap-3 py-2.5 border-b border-border last:border-0">
                    <div className="w-36 shrink-0">
                      <BankLogo bankId={bank.id} />
                    </div>
                      <Input
                        type="text"
                        inputMode="decimal"
                        placeholder="ej: 814,25"
                        value={bankBalances[bank.id]}
                        onChange={(e) => setBankBalances((prev) => ({ ...prev, [bank.id]: formatInputCurrency(e.target.value) }))}
                        onBlur={() => onUpdateBankBalance(bank.id, parseValue(bankBalances[bank.id]))}
                        onKeyDown={(e) => e.key === 'Enter' && onUpdateBankBalance(bank.id, parseValue(bankBalances[bank.id]))}
                        className="h-9 rounded-xl text-sm flex-1"
                        style={inputStyle}
                      />
                      <Button
                        size="sm"
                        onClick={() => onUpdateBankBalance(bank.id, parseValue(bankBalances[bank.id]))}
                        className="rounded-xl h-9 w-9 p-0 shrink-0"
                        style={{
                          background: 'hsl(var(--foreground))',
                          color: 'white',
                        }}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Plan B: importar un extracto en Excel si falla la conexión con el banco */}
      <div className="rounded-xl px-6 py-4 space-y-3" style={cardStyle}>
        <div>
          <h2 className="text-base font-semibold">Importar extracto (Excel)</h2>
          <p className="text-xs text-muted-foreground">
            Solo si falla la conexión con el banco. Los duplicados se detectan igual.
          </p>
        </div>
        <BankExcelImporter onImported={refetch ?? (() => {})} gastosRecurrentes={recurringExpenses} />
      </div>

      {/* Cargos fijos (gestión de internal_charges) */}
      <InternalChargesManager />

      {/* Notificaciones */}
      <div className="rounded-xl overflow-hidden" style={cardStyle}>
        <button
          onClick={() => setShowNotifications((v) => !v)}
          className="w-full flex items-center justify-between px-6 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: 'hsl(var(--muted))',
                boxShadow: 'none',
              }}
            >
              <Bell className="w-4 h-4 text-foreground" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Notificaciones</h2>
              <p className="text-xs text-muted-foreground">Recordatorios y alertas</p>
            </div>
          </div>
          {showNotifications
            ? <ChevronUp className="w-5 h-5 text-muted-foreground" />
            : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
        </button>
        {showNotifications && (
          <div className="px-6 pb-6 border-t border-border">
            <NotificationSettings />
          </div>
        )}
      </div>
    </div>
  );
};
