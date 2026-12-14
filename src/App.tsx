// ✅ CORREGIDO: eliminado import de Toaster (shadcn/ui) — sistema duplicado.
//    Solo se usa Sonner como sistema de notificaciones.
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { recordarDestino } from "@/lib/volverTrasLogin";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Onboarding from "./pages/Onboarding";
import NotFound from "./pages/NotFound";
import MonthlyReport from "./pages/MonthlyReport";
import ConectarBanco from "./pages/ConectarBanco";
import Privacidad from "./pages/Privacidad";
import Terminos from "./pages/Terminos";
import { Loader2 } from "lucide-react";
import ResetPassword from "./pages/ResetPassword";
import { ErrorBoundary } from "@/components/ErrorBoundary";

document.documentElement.classList.remove("dark");

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    // Recordar a dónde iba (p. ej. la vuelta del banco con ?code=…) para volver tras iniciar sesión.
    const destino = location.pathname + location.search;
    recordarDestino(destino);
    return <Navigate to="/auth" replace state={{ from: destino }} />;
  }

  return <>{children}</>;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/auth" element={<Auth />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/onboarding" element={
        <ProtectedRoute>
          <Onboarding />
        </ProtectedRoute>
      } />
      <Route path="/" element={
        <ProtectedRoute>
          <Index />
        </ProtectedRoute>
      } />
      <Route path="/informe" element={
        <ProtectedRoute>
          <MonthlyReport />
        </ProtectedRoute>
      } />
      <Route path="/conectar-banco" element={
        <ProtectedRoute>
          <ConectarBanco />
        </ProtectedRoute>
      } />
      <Route path="/privacidad" element={<Privacidad />} />
      <Route path="/terminos" element={<Terminos />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        {/* ✅ Solo Sonner — eliminado <Toaster /> de shadcn/ui */}
        <Sonner />
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
