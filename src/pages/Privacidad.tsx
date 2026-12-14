import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SEO } from '@/components/SEO';

const Privacidad = () => {
  const navigate = useNavigate();
  return (
    <main className="min-h-screen bg-background">
      <SEO title="Política de privacidad — MiCartera" description="Política de privacidad de MiCartera, app personal de finanzas." path="https://micartera.lovable.app/privacidad" />
      <article className="mx-auto max-w-2xl px-4 py-10 text-sm leading-relaxed text-foreground/90 space-y-4">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Volver
        </button>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Política de privacidad</h1>
        <p className="text-xs text-muted-foreground">Última actualización: diciembre de 2026</p>
        <p>MiCartera es una aplicación de finanzas personales de <strong>uso privado</strong>: la usa únicamente su titular para organizar sus propias cuentas. No se ofrece a terceros.</p>
        <h2 className="pt-2 text-base font-semibold text-foreground">Qué datos se tratan</h2>
        <p>Los que el propio usuario introduce (ingresos, gastos, categorías, objetivos) y, si conecta un banco, la lista de cuentas, saldos y movimientos de esas cuentas.</p>
        <h2 className="pt-2 text-base font-semibold text-foreground">Conexión bancaria</h2>
        <p>La conexión se hace mediante la banca abierta europea (PSD2) a través de Enable Banking Oy, proveedor de servicios de información sobre cuentas autorizado por la autoridad financiera de Finlandia. El usuario se identifica directamente en la web o app de su banco: MiCartera nunca recibe ni guarda sus credenciales bancarias. El acceso es de <strong>solo lectura</strong>, tiene una duración limitada (normalmente 180 días) y puede revocarse en cualquier momento desde la propia app o desde el banco.</p>
        <h2 className="pt-2 text-base font-semibold text-foreground">Dónde se guardan y para qué</h2>
        <p>Los datos se almacenan en la base de datos de la aplicación, protegidos por usuario, y se usan exclusivamente para mostrar al titular su situación financiera. No se venden, ceden ni comparten con terceros, ni se usan con fines publicitarios.</p>
        <h2 className="pt-2 text-base font-semibold text-foreground">Tus derechos</h2>
        <p>Puedes desconectar el banco, borrar tus datos o pedir una copia en cualquier momento escribiendo a <a className="underline" href="mailto:rubenc23@gmail.com">rubenc23@gmail.com</a>.</p>
      </article>
    </main>
  );
};

export default Privacidad;
