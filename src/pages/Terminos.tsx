import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SEO } from '@/components/SEO';

const Terminos = () => {
  const navigate = useNavigate();
  return (
    <main className="min-h-screen bg-background">
      <SEO title="Condiciones de uso — MiCartera" description="Condiciones de uso de MiCartera, app personal de finanzas." path="https://micartera.lovable.app/terminos" />
      <article className="mx-auto max-w-2xl px-4 py-10 text-sm leading-relaxed text-foreground/90 space-y-4">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Volver
        </button>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Condiciones de uso</h1>
        <p className="text-xs text-muted-foreground">Última actualización: diciembre de 2026</p>
        <p>MiCartera es una herramienta de <strong>uso personal y privado</strong> para llevar las finanzas de su titular. No es un servicio público ni comercial.</p>
        <h2 className="pt-2 text-base font-semibold text-foreground">Uso</h2>
        <p>La app muestra información a partir de los datos introducidos por el usuario y, en su caso, de los obtenidos de sus bancos en modo de solo lectura. No realiza pagos ni movimientos de dinero.</p>
        <h2 className="pt-2 text-base font-semibold text-foreground">Sin asesoramiento</h2>
        <p>La información y los cálculos que ofrece son orientativos y no constituyen asesoramiento financiero, fiscal ni de inversión.</p>
        <h2 className="pt-2 text-base font-semibold text-foreground">Disponibilidad</h2>
        <p>La sincronización con bancos depende de terceros (el banco y Enable Banking) y puede interrumpirse temporalmente o requerir que el usuario renueve su autorización.</p>
        <h2 className="pt-2 text-base font-semibold text-foreground">Contacto</h2>
        <p><a className="underline" href="mailto:rubenc23@gmail.com">rubenc23@gmail.com</a></p>
      </article>
    </main>
  );
};

export default Terminos;
