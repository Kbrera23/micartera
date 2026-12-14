import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Printer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/currency';
import { nombreBanco } from '@/lib/netWorth';
import {
  construirInforme, mesesConDatos, tituloMes, EntradaInforme,
} from '@/lib/monthlyReport';

/**
 * Informe mensual imprimible (A4). Solo LEE datos: no guarda ni cambia nada.
 * "Descargar PDF" usa la impresión del navegador (Guardar como PDF; en iPhone,
 * Compartir → Imprimir).
 */

const fechaES = (iso: string) => {
  const [y, m, d] = (iso || '').slice(0, 10).split('-');
  return d ? `${d}/${m}/${y}` : '';
};

const pctTxt = (actual: number, ref: number) => {
  if (!(ref > 0)) return '—';
  const p = ((actual - ref) / ref) * 100;
  return `${p > 0 ? '+' : ''}${p.toFixed(0)}%`;
};

export default function MonthlyReport() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [datos, setDatos] = useState<EntradaInforme | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelado = false;
    (async () => {
      try {
        const [perfil, gastos, categorias, ingresos, traspasos, fotos] = await Promise.all([
          supabase.from('profiles').select('monthly_income, rent').eq('user_id', user.id).maybeSingle(),
          supabase.from('expenses').select('id, name, amount, created_at, category_id, is_recurring, frequency, is_payment_record').eq('user_id', user.id),
          supabase.from('categories').select('id, name, color').eq('user_id', user.id),
          supabase.from('incomes').select('amount, tipo, fecha').eq('user_id', user.id),
          supabase.from('savings_log').select('anio, mes, cantidad').eq('user_id', user.id),
          supabase.from('net_worth_snapshots' as any).select('anio, mes, banco, saldo').eq('user_id', user.id),
        ]);
        if (cancelado) return;
        const fallo = [perfil, gastos, categorias, ingresos, traspasos].find(r => r.error);
        if (fallo?.error) throw fallo.error;
        setDatos({
          gastos: (gastos.data || []).map(g => ({ ...g, amount: Number(g.amount) })) as any,
          categorias: (categorias.data || []) as any,
          ingresos: (ingresos.data || []) as any,
          traspasos: (traspasos.data || []) as any,
          // Si la tabla de patrimonio falla, el informe sale igual (sin esa sección).
          fotos: fotos.error ? [] : ((fotos.data || []) as any[]).map(f => ({ ...f, saldo: Number(f.saldo) })),
          nomina: Number(perfil.data?.monthly_income || 0),
          alquiler: Number(perfil.data?.rent || 0),
        });
      } catch (e) {
        console.error('Error cargando el informe', e);
        if (!cancelado) setError('No se pudieron cargar los datos del informe.');
      }
    })();
    return () => { cancelado = true; };
  }, [user]);

  const meses = useMemo(() => (datos ? mesesConDatos(datos.gastos) : []), [datos]);
  const mes = params.get('mes') || meses[0] || '';
  const inf = useMemo(() => (datos && mes ? construirInforme(datos, mes) : null), [datos, mes]);

  useEffect(() => {
    if (inf) document.title = `Informe ${inf.titulo} — MiCartera`;
  }, [inf]);

  return (
    <div className="informe-raiz min-h-screen bg-background text-zinc-900">
      <style>{`
        @page { size: A4; margin: 14mm; }
        @media print {
          html, body { background: #fff !important; padding: 0 !important; }
          .no-print { display: none !important; }
          .informe-raiz { background: #fff !important; }
          .informe-hoja { box-shadow: none !important; margin: 0 !important; padding: 0 !important; max-width: none !important; }
          .evitar-corte { break-inside: avoid; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      {/* Barra de acciones (no se imprime) */}
      <div className="no-print sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-[820px] flex flex-wrap items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Volver
          </button>
          <div className="flex-1" />
          {meses.length > 0 && (
            <select
              value={mes}
              onChange={e => setParams({ mes: e.target.value })}
              className="h-9 rounded-md px-3 text-sm bg-card border border-border text-foreground"
              aria-label="Mes del informe"
            >
              {meses.map(k => <option key={k} value={k}>{tituloMes(k)}</option>)}
            </select>
          )}
          <button
            onClick={() => window.print()}
            disabled={!inf}
            className="flex items-center gap-2 h-9 rounded-md px-4 text-sm font-medium bg-foreground text-background hover:bg-foreground/90 disabled:opacity-50"
          >
            <Printer className="w-4 h-4" /> Descargar PDF
          </button>
        </div>
      </div>

      <div className="informe-hoja mx-auto max-w-[820px] my-6 bg-white border border-border rounded-xl p-8 sm:p-10">
        {error && <p className="text-rose-600">{error}</p>}
        {!error && !datos && (
          <p className="flex items-center gap-2 text-zinc-500"><Loader2 className="w-4 h-4 animate-spin" /> Cargando…</p>
        )}
        {datos && !inf && <p className="text-zinc-500">Todavía no hay gastos registrados para hacer un informe.</p>}

        {inf && (
          <>
            {/* Cabecera */}
            <header className="flex items-end justify-between border-b border-zinc-200 pb-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-zinc-500">Informe mensual</p>
                <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">{inf.titulo}</h1>
              </div>
              <p className="text-xs text-zinc-500 text-right">
                MiCartera<br />Generado el {new Date().toLocaleDateString('es-ES')}
              </p>
            </header>

            {/* 1. Resumen */}
            <section className="evitar-corte mt-6">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 mb-3">Resumen</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { t: 'Ingresos', v: inf.ingresos.total, s: inf.ingresos.extra > 0 ? `Nómina ${formatCurrency(inf.ingresos.nomina)} + ${formatCurrency(inf.ingresos.extra)} otros` : 'Nómina' },
                  { t: 'Gastos fijos', v: inf.fijos.total, s: `Alquiler ${formatCurrency(inf.fijos.alquiler)} + ${formatCurrency(inf.fijos.recurrentes)}` },
                  { t: 'Gasto del mes', v: inf.gasto, s: `${inf.numMovimientos} movimientos` },
                  { t: 'Ahorrado', v: inf.ahorro.total, s: 'Traspasos a tu ahorro' },
                ].map(c => (
                  <div key={c.t} className="rounded-lg border border-zinc-200 p-3">
                    <p className="text-xs text-zinc-500">{c.t}</p>
                    <p className="text-lg font-bold tabular-nums">{formatCurrency(c.v)}</p>
                    <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">{c.s}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-sm">
                Ingresos − fijos − gasto − ahorro:{' '}
                <b className={inf.resultado >= 0 ? 'text-emerald-700' : 'text-rose-700'}>{formatCurrency(inf.resultado)}</b>
                <span className="text-zinc-500"> {inf.resultado >= 0 ? '(te sobró)' : '(gastaste más de lo que entró)'}</span>
              </p>
            </section>

            {/* 2. Por categoría */}
            <section className="evitar-corte mt-8">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 mb-3">Gasto por categoría</h2>
              {inf.porCategoria.length === 0 ? (
                <p className="text-sm text-zinc-500">Sin gastos este mes.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-zinc-500 border-b border-zinc-200">
                      <th className="py-1.5 font-medium">Categoría</th>
                      <th className="py-1.5 font-medium w-[38%]"></th>
                      <th className="py-1.5 font-medium text-right">Importe</th>
                      <th className="py-1.5 font-medium text-right">%</th>
                      <th className="py-1.5 font-medium text-right">vs media</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inf.porCategoria.map(c => (
                      <tr key={c.nombre} className="border-b border-zinc-100">
                        <td className="py-1.5 pr-2">
                                                    {c.nombre}
                        </td>
                        <td className="py-1.5 pr-3">
                          <div className="h-1.5 rounded-full bg-zinc-100">
                            <div className="h-1.5 rounded-full bg-zinc-800" style={{ width: `${Math.max(2, c.pct)}%` }} />
                          </div>
                        </td>
                        <td className="py-1.5 text-right tabular-nums">{formatCurrency(c.importe)}</td>
                        <td className="py-1.5 text-right tabular-nums text-zinc-500">{c.pct.toFixed(0)}%</td>
                        <td className="py-1.5 text-right tabular-nums text-zinc-500">{inf.comparativa.media ? pctTxt(c.importe, c.media) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {/* 3. Comparativa */}
            <section className="evitar-corte mt-8">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 mb-3">Comparativa</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-zinc-200 p-3">
                  <p className="text-xs text-zinc-500">Mes anterior</p>
                  {inf.comparativa.anterior ? (
                    <p><b className="tabular-nums">{formatCurrency(inf.comparativa.anterior.gasto)}</b> en {tituloMes(inf.comparativa.anterior.clave)} · este mes {pctTxt(inf.gasto, inf.comparativa.anterior.gasto)}</p>
                  ) : <p className="text-zinc-500">Sin datos del mes anterior.</p>}
                </div>
                <div className="rounded-lg border border-zinc-200 p-3">
                  <p className="text-xs text-zinc-500">Tu media</p>
                  {inf.comparativa.media ? (
                    <p><b className="tabular-nums">{formatCurrency(inf.comparativa.media.gasto)}</b> al mes ({inf.comparativa.media.meses} meses) · este mes {pctTxt(inf.gasto, inf.comparativa.media.gasto)}</p>
                  ) : <p className="text-zinc-500">Aún no hay otros meses para comparar.</p>}
                </div>
              </div>
            </section>

            {/* 4. Top gastos */}
            <section className="evitar-corte mt-8">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 mb-3">Los 5 gastos más grandes</h2>
              {inf.top.length === 0 ? <p className="text-sm text-zinc-500">Sin gastos este mes.</p> : (
                <table className="w-full text-sm">
                  <tbody>
                    {inf.top.map((t, i) => (
                      <tr key={i} className="border-b border-zinc-100">
                        <td className="py-1.5 text-zinc-500 w-24 tabular-nums">{fechaES(t.fecha)}</td>
                        <td className="py-1.5">{t.name}</td>
                        <td className="py-1.5 text-zinc-500">{t.categoria}</td>
                        <td className="py-1.5 text-right tabular-nums font-medium">{formatCurrency(t.importe)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {/* 5. Patrimonio */}
            <section className="evitar-corte mt-8">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 mb-3">Patrimonio a final de mes</h2>
              {inf.patrimonio ? (
                <div className="text-sm">
                  <p className="text-lg font-bold tabular-nums">{formatCurrency(inf.patrimonio.total)}</p>
                  <ul className="mt-1 text-zinc-600">
                    {inf.patrimonio.porBanco.map(b => (
                      <li key={b.banco} className="flex justify-between max-w-xs">
                        <span>{nombreBanco(b.banco)}</span><span className="tabular-nums">{formatCurrency(b.saldo)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-zinc-500">No hay saldos guardados de este mes. Puedes añadirlos en el Resumen → Patrimonio.</p>
              )}
            </section>

            <footer className="mt-10 pt-3 border-t border-zinc-200 text-[11px] text-zinc-400">
              El gasto no incluye la categoría Ahorro ni los traspasos a tus cuentas, que se muestran como ahorro.
              La media usa los demás meses con gastos registrados.
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
