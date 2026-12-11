-- Patrimonio en el tiempo: una "foto" del saldo de cada cuenta por mes.
-- origen = 'auto'   -> la guarda la app al abrir el Dashboard (mes en curso).
-- origen = 'manual' -> la mete el usuario (meses pasados o corrección). La app
--                      nunca sobrescribe una foto manual con una automática.
CREATE TABLE IF NOT EXISTS public.net_worth_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  anio integer NOT NULL,
  mes integer NOT NULL CHECK (mes BETWEEN 1 AND 12),
  banco text NOT NULL,
  saldo numeric NOT NULL DEFAULT 0,
  origen text NOT NULL DEFAULT 'auto' CHECK (origen IN ('auto', 'manual')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, anio, mes, banco)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.net_worth_snapshots TO authenticated;
GRANT ALL ON public.net_worth_snapshots TO service_role;

ALTER TABLE public.net_worth_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users select own net_worth_snapshots" ON public.net_worth_snapshots;
CREATE POLICY "Users select own net_worth_snapshots" ON public.net_worth_snapshots
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users insert own net_worth_snapshots" ON public.net_worth_snapshots;
CREATE POLICY "Users insert own net_worth_snapshots" ON public.net_worth_snapshots
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users update own net_worth_snapshots" ON public.net_worth_snapshots;
CREATE POLICY "Users update own net_worth_snapshots" ON public.net_worth_snapshots
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users delete own net_worth_snapshots" ON public.net_worth_snapshots;
CREATE POLICY "Users delete own net_worth_snapshots" ON public.net_worth_snapshots
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS net_worth_snapshots_updated_at ON public.net_worth_snapshots;
CREATE TRIGGER net_worth_snapshots_updated_at
  BEFORE UPDATE ON public.net_worth_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS net_worth_snapshots_user_period_idx ON public.net_worth_snapshots(user_id, anio, mes);
