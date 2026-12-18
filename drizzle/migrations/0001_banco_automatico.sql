-- Sincronización bancaria 100 % automática y sin duplicados.
-- Idempotente: se puede ejecutar más de una vez.
--
-- Cada movimiento del banco se aplica UNA sola vez, en una única transacción:
-- se crea (o se enlaza) el gasto / ingreso / ahorro que le corresponde y el
-- movimiento queda marcado. Si algo falla a mitad, no se guarda nada y se
-- reintenta en la siguiente sincronización. Dos procesos a la vez (la tarea
-- programada y la app abierta) no pueden aplicar el mismo movimiento dos veces:
-- el movimiento se bloquea y el enlace es único.

-- 1) Enlace gasto/ingreso ↔ movimiento del banco (único: un movimiento, un apunte)
alter table public.expenses add column if not exists bank_transaction_id uuid
  references public.bank_transactions(id) on delete set null;
create unique index if not exists expenses_bank_transaction_uidx
  on public.expenses(bank_transaction_id) where bank_transaction_id is not null;

alter table public.incomes add column if not exists bank_transaction_id uuid
  references public.bank_transactions(id) on delete set null;
create unique index if not exists incomes_bank_transaction_uidx
  on public.incomes(bank_transaction_id) where bank_transaction_id is not null;

-- 2) Qué se hizo con cada movimiento
alter table public.bank_transactions add column if not exists clase text;        -- gasto | fijo | ingreso | traspaso
alter table public.bank_transactions add column if not exists categoria text;
alter table public.bank_transactions add column if not exists procesado_at timestamptz;

-- 3) Desde qué fecha se aplica todo solo. Lo anterior (el historial de hasta
--    2 años que trae la primera conexión) queda para revisarlo mes a mes y
--    nunca se mete de golpe. Para quien ya existe: desde el 1 de este mes.
alter table public.profiles add column if not exists banco_auto_desde date
  default (date_trunc('month', now()))::date;
update public.profiles set banco_auto_desde = (date_trunc('month', now()))::date
  where banco_auto_desde is null;

-- 4) Aplicar un movimiento (solo lo llama el servidor con la service role)
create or replace function public.aplicar_movimiento_banco(
  p_tx uuid,
  p_clase text,                 -- gasto | fijo | ingreso | traspaso
  p_nombre text,
  p_categoria text default 'Otros',
  p_tipo_ingreso text default 'ingreso',   -- ingreso | nomina
  p_transfer_tipo text default 'transferencia',
  p_transfer_destino text default ''
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  tx public.bank_transactions%rowtype;
  v_importe numeric(12,2);
  v_fecha timestamptz;
  v_cat uuid;
  v_existente uuid;
  v_resultado text;
begin
  -- Bloquea el movimiento: si otro proceso lo está aplicando, espera; si ya
  -- estaba aplicado, no hace nada.
  select * into tx from public.bank_transactions where id = p_tx for update;
  if not found then return 'no_existe'; end if;
  if tx.reviewed then return 'ya_aplicado'; end if;

  v_importe := abs(tx.amount);
  v_fecha := (tx.booking_date::timestamp + interval '12 hours') at time zone 'Europe/Madrid';

  if p_clase = 'gasto' then
    -- ¿Ya estaba apuntado a mano o desde el Excel? Mismo importe, ±3 días y sin
    -- enlazar a otro movimiento → se enlaza ese en vez de crear otro.
    select e.id into v_existente from public.expenses e
     where e.user_id = tx.user_id
       and e.bank_transaction_id is null
       and coalesce(e.is_recurring, false) = false
       and abs(e.amount - v_importe) < 0.005
       and e.created_at::date between tx.booking_date - 3 and tx.booking_date + 3
     order by (lower(e.name) = lower(p_nombre)) desc,
              abs(e.created_at::date - tx.booking_date)
     limit 1
     for update skip locked;

    if v_existente is not null then
      update public.expenses set bank_transaction_id = tx.id where id = v_existente;
      v_resultado := 'gasto_enlazado';
    else
      select c.id into v_cat from public.categories c
       where c.user_id = tx.user_id and lower(trim(c.name)) = lower(trim(coalesce(nullif(p_categoria, ''), 'Otros')))
       limit 1;
      if v_cat is null then
        insert into public.categories (user_id, name, color, icon, budget_limit, is_default)
        values (tx.user_id, coalesce(nullif(p_categoria, ''), 'Otros'), '#6b7280', '📁', 0, false)
        returning id into v_cat;
      end if;
      insert into public.expenses (user_id, name, amount, category_id, created_at,
                                   is_recurring, frequency, bank, is_payment_record, bank_transaction_id)
      values (tx.user_id, coalesce(nullif(p_nombre, ''), tx.concepto), v_importe, v_cat, v_fecha,
              false, 'monthly', null, false, tx.id);
      v_resultado := 'gasto';
    end if;

  elsif p_clase = 'ingreso' then
    select i.id into v_existente from public.incomes i
     where i.user_id = tx.user_id
       and i.bank_transaction_id is null
       and abs(i.amount - v_importe) < 0.005
       and i.fecha::date between tx.booking_date - 3 and tx.booking_date + 3
     limit 1
     for update skip locked;

    if v_existente is not null then
      update public.incomes set bank_transaction_id = tx.id where id = v_existente;
      v_resultado := 'ingreso_enlazado';
    else
      insert into public.incomes (user_id, concepto, amount, fecha, tipo, bank_transaction_id)
      values (tx.user_id, coalesce(nullif(p_nombre, ''), tx.concepto), v_importe, v_fecha,
              coalesce(nullif(p_tipo_ingreso, ''), 'ingreso'), tx.id);
      v_resultado := 'ingreso';
    end if;

    -- La nómina más reciente pasa a ser la «Nómina» del perfil.
    if p_tipo_ingreso = 'nomina' and not exists (
      select 1 from public.incomes i
       where i.user_id = tx.user_id and i.tipo = 'nomina' and i.fecha::date > tx.booking_date
    ) then
      update public.profiles set monthly_income = v_importe where user_id = tx.user_id;
    end if;

  elsif p_clase = 'traspaso' then
    insert into public.savings_log (user_id, tipo, destino, cantidad, mes, anio)
    values (tx.user_id, coalesce(nullif(p_transfer_tipo, ''), 'transferencia'), coalesce(p_transfer_destino, ''),
            v_importe, extract(month from tx.booking_date)::int, extract(year from tx.booking_date)::int)
    on conflict (user_id, tipo, mes, anio)
      do update set cantidad = public.savings_log.cantidad + excluded.cantidad;
    v_resultado := 'traspaso';

  elsif p_clase = 'fijo' then
    -- Ya está contado en «Alquiler y gastos fijos»: solo se marca.
    v_resultado := 'fijo';

  else
    raise exception 'Clase desconocida: %', p_clase;
  end if;

  update public.bank_transactions
     set reviewed = true, clase = p_clase, categoria = p_categoria, procesado_at = now()
   where id = tx.id;

  return v_resultado;
end $$;

revoke all on function public.aplicar_movimiento_banco(uuid, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.aplicar_movimiento_banco(uuid, text, text, text, text, text, text) to service_role;

-- 5) Enlazar lo que ya se revisó a mano antes de este cambio (la revisión guardaba
--    el gasto con la fecha exacta del banco). Así un movimiento nuevo nunca
--    «se queda» con el gasto de otro movimiento ya revisado.
do $$
declare
  r record;
  v uuid;
begin
  for r in
    select t.id, t.user_id, t.amount, t.booking_date
      from public.bank_transactions t
     where t.reviewed and t.procesado_at is null
       and not exists (select 1 from public.expenses e where e.bank_transaction_id = t.id)
       and not exists (select 1 from public.incomes i where i.bank_transaction_id = t.id)
     order by t.booking_date, t.id
  loop
    v := null;
    if r.amount < 0 then
      select e.id into v from public.expenses e
       where e.user_id = r.user_id and e.bank_transaction_id is null
         and coalesce(e.is_recurring, false) = false
         and abs(e.amount - abs(r.amount)) < 0.005
         and e.created_at::date = r.booking_date
       limit 1;
      if v is not null then update public.expenses set bank_transaction_id = r.id where id = v; end if;
    else
      select i.id into v from public.incomes i
       where i.user_id = r.user_id and i.bank_transaction_id is null
         and abs(i.amount - r.amount) < 0.005
         and i.fecha::date = r.booking_date
       limit 1;
      if v is not null then update public.incomes set bank_transaction_id = r.id where id = v; end if;
    end if;
  end loop;
end $$;
