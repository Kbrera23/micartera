import { useEffect, useMemo, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Landmark, Loader2, PencilLine, TrendingDown, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatCurrencyCompact } from '@/lib/currency';
import { cn } from '@/lib/utils';
import {
  Foto, saldosActuales, fotosAutoPendientes, construirSerie, variacionUltimoMes,
  mesesRecientes, nombreBanco, colorBanco, claveMes,
} from '@/lib/netWorth';

/**
 * Patrimonio en el tiempo.
 * - Guarda sola la "foto" del mes en curso (saldo de cada cuenta) al abrir el Dashboard.
 * - Permite meter a mano el saldo de meses pasados ("Añadir meses anteriores").
 * - Muestra la evolución de los últimos 12 meses, apilada por cuenta.
 */

interface Props {
  userBanks: { bank: string; initial_balance: number }[];
  savingsByBank: Record<string, number>;
}

const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const NetWorthCard = ({ userBanks, savingsByBank }: Props) => {
  const { user } = useAuth();
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [cargado, setCargado] = useState(false);

  const actuales = useMemo(() => saldosActuales(userBanks, savingsByBank), [userBanks, savingsByBank]);
  const bancosActivos = useMemo(() => userBanks.map(b => b.bank), [userBanks]);
  const totalActual = actuales.reduce((s, a) => s + a.saldo, 0);

  // 1) Cargar las fotos guardadas
  useEffect(() => {
    if (!user) return;
    let cancelado = false;
    (async () => {
      const { data, error } = await supabase
        .from('net_worth_snapshots' as any)
        .select('anio, mes, banco, saldo, origen')
        .eq('user_id', user.id);
      if (cancelado) return;
      if (error) console.error('Error cargando patrimonio', error);
      setFotos(((data || []) as any[]).map(r => ({ ...r, saldo: Number(r.saldo) })) as Foto[]);
      setCargado(true);
    })();
    return () => { cancelado = true; };
  }, [user]);

  // 2) Guardar la foto automática del mes en curso. Espera un momento para que
  //    los saldos terminen de cargar y solo escribe si algo ha cambiado.
  useEffect(() => {
    if (!user || !cargado || actuales.length === 0) return;
    const t = setTimeout(async () => {
      const hoy = new Date();
      const anio = hoy.getFullYear();
      const mes = hoy.getMonth() + 1;
      const delMes = fotos.filter(f => f.anio === anio && f.mes === mes);
      const pendientes = fotosAutoPendientes(actuales, delMes);
      if (!pendientes.length) return;
      const { error } = await supabase.from('net_worth_snapshots' as any).upsert(
        pendientes.map(p => ({ user_id: user.id, anio, mes, banco: p.banco, saldo: p.saldo, origen: 'auto' })),
        { onConflict: 'user_id,anio,mes,banco' },
      );
      if (error) { console.error('Error guardando la foto del mes', error); return; }
      setFotos(prev => [
        ...prev.filter(f => !(f.anio === anio && f.mes === mes && pendientes.some(p => p.banco === f.banco))),
        ...pendientes.map(p => ({ anio, mes, banco: p.banco, saldo: p.saldo, origen: 'auto' as const })),
      ]);
    }, 2000);
    return () => clearTimeout(t);
  }, [user, cargado, actuales, fotos]);

  const serie = useMemo(() => construirSerie(fotos, 12), [fotos]);
  const variacion = useMemo(() => variacionUltimoMes(serie), [serie]);
  const bancosEnSerie = useMemo(() => {
    const ids = new Set<string>();
    serie.forEach(p => Object.keys(p.porBanco).forEach(b => ids.add(b)));
    return Array.from(ids);
  }, [serie]);
  const datosGrafico = useMemo(
    () => serie.map(p => ({ etiqueta: p.etiqueta, total: p.total, ...p.porBanco })),
    [serie],
  );

  // ─── Añadir / corregir meses anteriores ─────────────────────────────────
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const opcionesMes = useMemo(() => mesesRecientes(new Date(), 24), []);
  const [mesSel, setMesSel] = useState(() => {
    const o = mesesRecientes(new Date(), 2)[1];
    return claveMes(o.anio, o.mes);
  });
  const [valores, setValores] = useState<Record<string, string>>({});

  // Al abrir o cambiar de mes, rellenar con lo que ya haya guardado ese mes.
  useEffect(() => {
    if (!abierto) return;
    const [a, m] = mesSel.split('-').map(Number);
    const v: Record<string, string> = {};
    for (const b of bancosActivos) {
      const f = fotos.find(x => x.anio === a && x.mes === m && x.banco === b);
      v[b] = f ? String(f.saldo) : '';
    }
    setValores(v);
  }, [abierto, mesSel, bancosActivos, fotos]);

  const guardarManual = async () => {
    if (!user) return;
    const [anio, mes] = mesSel.split('-').map(Number);
    const filas = bancosActivos
      .map(banco => ({ banco, txt: (valores[banco] ?? '').trim().replace(',', '.') }))
      .filter(x => x.txt !== '')
      .map(x => ({ banco: x.banco, saldo: Number(x.txt) }));
    if (filas.some(f => !isFinite(f.saldo))) {
      toast.error('Revisa los importes: alguno no es un número');
      return;
    }
    if (!filas.length) { setAbierto(false); return; }
    setGuardando(true);
    const { error } = await supabase.from('net_worth_snapshots' as any).upsert(
      filas.map(f => ({ user_id: user.id, anio, mes, banco: f.banco, saldo: f.saldo, origen: 'manual' })),
      { onConflict: 'user_id,anio,mes,banco' },
    );
    setGuardando(false);
    if (error) {
      console.error('Error guardando saldos', error);
      toast.error('No se pudieron guardar los saldos');
      return;
    }
    setFotos(prev => [
      ...prev.filter(f => !(f.anio === anio && f.mes === mes && filas.some(x => x.banco === f.banco))),
      ...filas.map(f => ({ anio, mes, banco: f.banco, saldo: f.saldo, origen: 'manual' as const })),
    ]);
    toast.success(`Saldos de ${MESES_LARGOS[mes - 1]} ${anio} guardados`);
    setAbierto(false);
  };

  if (userBanks.length === 0) return null;

  const sube = (variacion?.importe ?? 0) >= 0;

  return (
    <div className="glass-card rounded-2xl p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Landmark className="w-4 h-4 text-primary" />
            Patrimonio
          </div>
          <p className="mt-1 text-2xl font-bold font-mono tracking-tight text-foreground">
            {formatCurrency(totalActual)}
          </p>
          {variacion && (
            <p className={cn('text-xs flex items-center gap-1', sube ? 'text-emerald-400' : 'text-rose-400')}>
              {sube ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              {sube ? '+' : ''}{formatCurrency(variacion.importe)}
              {variacion.pct !== null && ` (${sube ? '+' : ''}${variacion.pct.toFixed(1)}%)`} respecto al mes anterior
            </p>
          )}
        </div>
        <Button variant="outline" size="sm" className="rounded-xl gap-2 shrink-0" onClick={() => setAbierto(true)}>
          <PencilLine className="w-4 h-4" />
          Añadir meses anteriores
        </Button>
      </div>

      {serie.length >= 2 ? (
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={datosGrafico} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
              <XAxis dataKey="etiqueta" tick={{ fontSize: 11, fill: 'hsl(200 15% 60%)' }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v: number) => formatCurrencyCompact(v)}
                tick={{ fontSize: 11, fill: 'hsl(200 15% 60%)' }}
                axisLine={false} tickLine={false} width={64}
              />
              <Tooltip
                formatter={(v: number, name: string) => [formatCurrency(v), nombreBanco(name)]}
                labelFormatter={(l: string, payload: any[]) => {
                  const total = payload?.[0]?.payload?.total;
                  return total !== undefined ? `${l} · ${formatCurrency(total)}` : l;
                }}
                contentStyle={{ background: 'hsl(200 40% 11%)', border: '1px solid hsl(186 60% 50% / 0.2)', borderRadius: 12, fontSize: 12 }}
                itemStyle={{ color: '#fff' }}
              />
              {bancosEnSerie.map(b => (
                <Area
                  key={b}
                  type="monotone"
                  dataKey={b}
                  stackId="patrimonio"
                  stroke={colorBanco(b)}
                  fill={colorBanco(b)}
                  fillOpacity={0.35}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          El gráfico se irá llenando solo: cada mes se guarda el saldo de tus cuentas.
          Si quieres verlo ya con meses anteriores, usa «Añadir meses anteriores».
        </p>
      )}

      {serie.length >= 2 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {bancosEnSerie.map(b => (
            <span key={b} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: colorBanco(b) }} />
              {nombreBanco(b)}
            </span>
          ))}
        </div>
      )}

      <Dialog open={abierto} onOpenChange={o => { if (!guardando) setAbierto(o); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Saldos de un mes</DialogTitle>
            <DialogDescription>
              Escribe el saldo que tenía cada cuenta a final de mes (lo ves en la app de cada banco).
              Deja en blanco las que no quieras tocar.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <select
              value={mesSel}
              onChange={e => setMesSel(e.target.value)}
              className="w-full h-10 rounded-xl text-sm px-3 bg-secondary/70 border border-border text-foreground"
              aria-label="Mes"
            >
              {opcionesMes.map(o => (
                <option key={claveMes(o.anio, o.mes)} value={claveMes(o.anio, o.mes)}>
                  {MESES_LARGOS[o.mes - 1].charAt(0).toUpperCase() + MESES_LARGOS[o.mes - 1].slice(1)} {o.anio}
                </option>
              ))}
            </select>

            {bancosActivos.map(b => (
              <label key={b} className="flex items-center gap-3 text-sm">
                <span className="w-32 shrink-0 flex items-center gap-2 text-foreground">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: colorBanco(b) }} />
                  {nombreBanco(b)}
                </span>
                <div className="relative flex-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={valores[b] ?? ''}
                    onChange={e => setValores(v => ({ ...v, [b]: e.target.value }))}
                    placeholder="—"
                    disabled={guardando}
                    className="w-full px-3 py-2 pr-8 bg-secondary/70 border border-border rounded-xl text-foreground text-right font-mono"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">€</span>
                </div>
              </label>
            ))}
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" onClick={() => setAbierto(false)} disabled={guardando}>Cancelar</Button>
            <Button onClick={guardarManual} disabled={guardando}>
              {guardando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Guardar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
