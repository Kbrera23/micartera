import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Check, AlertTriangle, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SEO } from '@/components/SEO';
import {
  BANCOS_CONECTABLES, llamarBanco, nombreBanco, haceCuanto, diasRestantes, type ConexionBanco,
} from '@/lib/bankSync';
import { formatCurrency } from '@/lib/currency';

type Resultado = { bank: string; cuentas: number; nuevos: number; saldo: number | null; estado: string; error?: string };

/**
 * Conexión con el banco (Enable Banking).
 * - Sin parámetros: estado de las conexiones y botones para conectar/renovar/desconectar.
 * - Con ?code&state: vuelta desde el banco tras autorizar → termina la conexión.
 */
const ConectarBanco = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [conexiones, setConexiones] = useState<ConexionBanco[] | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const terminado = useRef(false);

  const cargar = async () => {
    try {
      const r = await llamarBanco<{ conexiones: ConexionBanco[] }>('status');
      setConexiones(r.conexiones || []);
    } catch (e) {
      setConexiones([]);
      setError(e instanceof Error ? e.message : 'No se pudo consultar el estado');
    }
  };

  useEffect(() => {
    const code = params.get('code');
    const state = params.get('state');
    const err = params.get('error');
    if (err) {
      setError(params.get('error_description') || 'El banco no autorizó el acceso.');
      setParams({}, { replace: true });
      cargar();
      return;
    }
    if (code && state && !terminado.current) {
      terminado.current = true;
      setOcupado('finish');
      llamarBanco<Resultado>('finish', { code, state })
        .then(r => { setResultado(r); if (r.error) setError(r.error); })
        .catch(e => setError(e instanceof Error ? e.message : 'No se pudo completar la conexión'))
        .finally(() => { setOcupado(null); setParams({}, { replace: true }); cargar(); });
      return;
    }
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const conectar = async (bank: string) => {
    setOcupado(bank); setError(null);
    try {
      const { url } = await llamarBanco<{ url: string }>('start', { bank });
      window.location.href = url;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar la conexión');
      setOcupado(null);
    }
  };

  const desconectar = async (c: ConexionBanco) => {
    setOcupado(c.id);
    try {
      await llamarBanco('disconnect', { id: c.id });
      toast.success(`${nombreBanco(c.bank)} desconectado. Tus movimientos ya importados se conservan.`);
      await cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo desconectar');
    } finally {
      setOcupado(null);
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <SEO title="Conectar banco — MiCartera" description="Conecta tu banco para sincronizar movimientos." path="https://micartera.lovable.app/conectar-banco" />
      <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">
        <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Volver
        </button>

        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Conexión bancaria</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tus movimientos llegan solos desde el banco. Tú los revisas antes de que cuenten.
          </p>
        </div>

        {ocupado === 'finish' && (
          <div className="glass-card rounded-xl p-5 flex items-center gap-3 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" /> Conectando y trayendo tus movimientos…
          </div>
        )}

        {resultado && !resultado.error && (
          <div className="glass-card rounded-xl p-5 space-y-3">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Check className="w-4 h-4 text-income" /> {nombreBanco(resultado.bank)} conectado
            </p>
            <p className="text-sm text-muted-foreground">
              {resultado.nuevos} movimientos traídos
              {resultado.saldo !== null && <> · saldo actual <span className="text-foreground font-mono">{formatCurrency(resultado.saldo)}</span></>}
            </p>
            <Button size="sm" onClick={() => navigate('/')}>Revisar movimientos en el Resumen</Button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> <span>{error}</span>
          </div>
        )}

        <section className="glass-card rounded-xl">
          <h2 className="px-5 pt-5 pb-3 text-sm font-medium text-foreground">Tus bancos</h2>
          {conexiones === null ? (
            <div className="px-5 pb-5 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin inline mr-2" />Cargando…</div>
          ) : (
            <ul className="border-t border-border divide-y divide-border">
              {BANCOS_CONECTABLES.map(b => {
                const c = (conexiones || []).find(x => x.bank === b.id);
                const dias = c ? diasRestantes(c.valid_until) : null;
                const caducada = c && (c.status === 'expired' || (dias !== null && dias <= 0));
                return (
                  <li key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                    <span className="h-2 w-2 rounded-full" style={{ background: `hsl(var(--${b.id}))` }} aria-hidden />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{b.nombre}</p>
                      <p className="text-xs text-muted-foreground">
                        {!c && 'Sin conectar'}
                        {c && caducada && 'Autorización caducada: renueva para seguir sincronizando'}
                        {c && !caducada && c.status === 'error' && `Error: ${c.last_error ?? 'desconocido'}`}
                        {c && !caducada && c.status === 'active' && (
                          <>Sincronizado {haceCuanto(c.last_sync_at)}{dias !== null && ` · autorización válida ${dias} días más`}
                            {c.accounts?.[0]?.iban && ` · ${c.accounts[0].iban}`}</>
                        )}
                      </p>
                    </div>
                    {c ? (
                      <>
                        <Button size="sm" variant={caducada ? 'default' : 'outline'} className="h-8"
                          disabled={!!ocupado} onClick={() => conectar(b.id)}>
                          {ocupado === b.id ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Renovar'}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 text-muted-foreground"
                          disabled={!!ocupado} onClick={() => desconectar(c)}>
                          {ocupado === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Desconectar'}
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" className="h-8" disabled={!!ocupado} onClick={() => conectar(b.id)}>
                        {ocupado === b.id ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Conectar'}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <p className="flex gap-2 text-xs text-muted-foreground leading-relaxed">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          La conexión usa la banca abierta europea (PSD2) a través de Enable Banking, entidad autorizada.
          Te identificas en la web de tu banco: micartera nunca ve tus claves y solo puede leer, no mover dinero.
          {' '}Trade Republic no está disponible por esta vía: su saldo se sigue anotando a mano.
        </p>
      </div>
    </main>
  );
};

export default ConectarBanco;
