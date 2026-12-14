import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader2, Wallet, Eye, EyeOff } from 'lucide-react';
import { SEO } from '@/components/SEO';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [validSession, setValidSession] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setValidSession(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Las contraseñas no coinciden');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast.error('Error al actualizar la contraseña');
    } else {
      toast.success('Contraseña actualizada correctamente');
      navigate('/');
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-4">
      <SEO
        title="Restablecer contraseña — MiCartera"
        description="Define una nueva contraseña para tu cuenta de MiCartera."
        path="https://micartera.lovable.app/reset-password"
      />
      <div className="w-full max-w-[400px]">
        <p className="mb-8 text-center text-[15px] font-semibold tracking-tight text-foreground">micartera</p>
        <div className="rounded-xl border border-border bg-card">
          <div className="pt-8 pb-2 px-8">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Nueva contraseña</h1>
            <p className="mt-1 text-sm text-muted-foreground">Introduce tu nueva contraseña</p>
          </div>

          <div className="px-8 pb-8 space-y-4">
            {!validSession ? (
              <p className="text-center text-muted-foreground text-sm py-4">
                Enlace inválido o expirado. Solicita uno nuevo desde la pantalla de inicio de sesión.
              </p>
            ) : (
              <form onSubmit={handleReset} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">
                    Nueva contraseña
                  </Label>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Mínimo 6 caracteres"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 rounded-md text-foreground placeholder:text-muted-foreground pr-10"

                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">
                    Confirmar contraseña
                  </Label>
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Repite la contraseña"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-11 rounded-md text-foreground placeholder:text-muted-foreground"

                    required
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full h-11 rounded-md text-sm font-semibold"
                  disabled={loading}
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Guardar nueva contraseña'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}