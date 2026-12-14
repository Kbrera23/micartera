import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { consumirDestino } from '@/lib/volverTrasLogin';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Loader2, ArrowRight, Wallet, ArrowLeft } from 'lucide-react';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { SEO } from '@/components/SEO';

const emailSchema = z.string().email('Email inválido');
const passwordSchema = z.string().min(6, 'La contraseña debe tener al menos 6 caracteres');

const generateOrbs = () =>
  Array.from({ length: 5 }, (_, i) => ({
    id: i,
    size: 200 + Math.random() * 300,
    x: Math.random() * 100,
    y: Math.random() * 100,
    delay: i * 1.2,
    duration: 8 + Math.random() * 6,
    hue: [186, 195, 200, 186, 195][i],
  }));

export default function Auth() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<'auth' | 'forgot'>('auth');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const { signIn, signUp, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const irADestino = () => navigate(consumirDestino((location.state as { from?: string } | null)?.from), { replace: true });
  const orbs = useMemo(generateOrbs, []);

  const containerRef = useRef<HTMLDivElement>(null);
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (user) irADestino();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Cleanup RAF on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    cancelAnimationFrame(rafRef.current);
    // Capture values before the async RAF executes
    const clientX = e.clientX;
    const clientY = e.clientY;
    const currentTarget = e.currentTarget;

    rafRef.current = requestAnimationFrame(() => {
      // Guard: element may have unmounted by the time RAF fires
      if (!containerRef.current || !currentTarget) return;
      const rect = currentTarget.getBoundingClientRect();
      if (!rect) return;
      const mx = (clientX - rect.left) / rect.width;
      const my = (clientY - rect.top) / rect.height;
      const dx = (mx - 0.5) * 2;
      const dy = (my - 0.5) * 2;
      setMouse({ x: mx, y: my });
      setTilt({ x: dy * 12, y: -dx * 12 });
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setTilt({ x: 0, y: 0 });
    setMouse({ x: 0.5, y: 0.5 });
  }, []);

  const validateInputs = () => {
    try {
      emailSchema.parse(email);
      passwordSchema.parse(password);
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) toast.error(error.errors[0].message);
      return false;
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateInputs()) return;
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      toast.error(error.message.includes('Invalid login credentials') ? 'Email o contraseña incorrectos' : error.message);
    }
    // Si va bien, el efecto de `user` lleva al destino (una sola navegación).
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateInputs()) return;
    setLoading(true);
    const { error } = await signUp(email, password);
    setLoading(false);
    if (error) {
      toast.error(error.message.includes('already registered') ? 'Este email ya está registrado' : error.message);
    } else {
      toast.success('Cuenta creada. Revisa tu email para confirmar.');
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      emailSchema.parse(forgotEmail);
    } catch {
      toast.error('Introduce un email válido');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast.error('Error al enviar el email. Inténtalo de nuevo.');
    } else {
      setForgotSent(true);
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background px-4">
      <SEO
        title="Iniciar sesión — MiCartera"
        description="Accede a MiCartera para gestionar tu nómina, gastos, ahorro y objetivos financieros."
        path="https://micartera.lovable.app/auth"
      />

      <div className="w-full max-w-[400px]">
        <div className="mb-8 text-center">
          <p className="text-[15px] font-semibold tracking-tight text-foreground">micartera</p>
        </div>

        <div className="rounded-xl border border-border bg-card">
          {/* Header */}
          <div className="pt-8 pb-2 px-8">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {view === 'forgot' ? 'Recupera tu acceso' : 'Accede a tu cuenta'}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {view === 'forgot' ? 'Te enviaremos un enlace por email.' : 'Tus finanzas personales, en orden.'}
            </p>
          </div>

          {/* Content */}
          <div className="px-8 pb-8 pt-4">

            {/* ===== VISTA RECUPERAR CONTRASEÑA ===== */}
            {view === 'forgot' ? (
              <div className="space-y-4">
                {forgotSent ? (
                  <div className="text-center space-y-4 py-4">
                    <div className="text-4xl">📬</div>
                    <p className="text-foreground/80 text-sm leading-relaxed">
                      Te hemos enviado un enlace a <span className="text-foreground font-medium">{forgotEmail}</span>. Revisa tu bandeja de entrada.
                    </p>
                    <button
                      onClick={() => { setView('auth'); setForgotSent(false); setForgotEmail(''); }}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 mx-auto"
                    >
                      <ArrowLeft className="w-3 h-3" /> Volver al inicio de sesión
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="text-muted-foreground text-sm">
                      Introduce tu email y te enviaremos un enlace para restablecer tu contraseña.
                    </p>
                    <form onSubmit={handleForgotPassword} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="forgot-email" className="text-sm font-medium text-foreground">
                          Email
                        </Label>
                        <Input
                          id="forgot-email"
                          type="email"
                          placeholder="tu@email.com"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          className="h-11 rounded-md text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30 transition-all"

                          autoComplete="email"
                          required
                        />
                      </div>
                      <Button
                        type="submit"
                        className="w-full h-11 rounded-md text-sm font-semibold"
                        disabled={loading}
                      >
                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Enviar enlace'}
                      </Button>
                    </form>
                    <button
                      onClick={() => setView('auth')}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 mx-auto"
                    >
                      <ArrowLeft className="w-3 h-3" /> Volver
                    </button>
                  </>
                )}
              </div>
            ) : (

            /* ===== VISTA LOGIN / REGISTRO ===== */
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6 bg-muted border border-border rounded-xl h-11">
                <TabsTrigger
                  value="login"
                  className="rounded-lg text-sm font-medium data-[state=active]:bg-background data-[state=active]:text-foreground text-muted-foreground transition-all"
                >
                  Iniciar Sesión
                </TabsTrigger>
                <TabsTrigger
                  value="register"
                  className="rounded-lg text-sm font-medium data-[state=active]:bg-background data-[state=active]:text-foreground text-muted-foreground transition-all"
                >
                  Registrarse
                </TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email" className="text-sm font-medium text-foreground">Email</Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="tu@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-11 rounded-md text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30 transition-all"

                      autoComplete="email"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="login-password" className="text-sm font-medium text-foreground">Contraseña</Label>
                    <Input
                      id="login-password"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 rounded-md text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30 transition-all"

                      autoComplete="current-password"
                      required
                    />
                  </div>

                  {/* Enlace recuperar contraseña */}
                  <div className="text-right">
                    <button
                      type="button"
                      onClick={() => setView('forgot')}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 rounded-md text-sm font-semibold group relative overflow-hidden"
                    disabled={loading}
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        Entrar
                        <ArrowRight className="w-4 h-4 ml-2 " />
                      </>
                    )}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="register">
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="register-email" className="text-sm font-medium text-foreground">Email</Label>
                    <Input
                      id="register-email"
                      type="email"
                      placeholder="tu@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-11 rounded-md text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30 transition-all"

                      autoComplete="email"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-password" className="text-sm font-medium text-foreground">Contraseña</Label>
                    <Input
                      id="register-password"
                      type="password"
                      placeholder="Mínimo 6 caracteres"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 rounded-md text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30 transition-all"

                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-11 rounded-md text-sm font-semibold group relative overflow-hidden"
                    disabled={loading}
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        Crear Cuenta
                        <ArrowRight className="w-4 h-4 ml-2 " />
                      </>
                    )}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
            )}
          </div>
        </div>
      </div>

      <p className="absolute bottom-6 text-[11px] text-muted-foreground tracking-widest uppercase font-medium">
        MiCartera · v3.0
      </p>
    </main>
  );
}