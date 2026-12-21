-- Limpia los movimientos del banco que entraron dos veces.
-- Idempotente: se puede ejecutar más de una vez.
--
-- El Santander da a veces un mismo movimiento primero sin identificador (la app
-- le calcula uno, «santander:h:…») y días después con uno propio
-- («santander:2026-12-14.6»), así que se guardó dos veces. Desde ahora la
-- sincronización lo evita comparando día, importe y texto; esto arregla lo que
-- ya había entrado.
--
-- Para cada grupo con el mismo banco, día, importe y texto, el número real de
-- movimientos es el mayor entre los que tienen id del banco y los que no (dos
-- Bizums iguales el mismo día siguen siendo dos). El resto se marca como
-- «duplicado» (no se borra del banco) y se quita el gasto o ingreso que había
-- generado, para que no cuente dos veces.

do $$
declare
  r record;
  n_gastos int := 0;
  n_ingresos int := 0;
  n_marcados int := 0;
begin
  for r in
    with g as (
      select t.id, t.clase,
             row_number() over (
               partition by t.user_id, t.bank, t.booking_date, t.amount,
                            upper(regexp_replace(trim(t.concepto), '\s+', ' ', 'g'))
               order by (t.external_id like '%:h:%'), t.created_at, t.id
             ) as orden,
             greatest(
               count(*) filter (where t.external_id not like '%:h:%') over w,
               count(*) filter (where t.external_id like '%:h:%') over w
             ) as reales
        from public.bank_transactions t
       where coalesce(t.clase, '') <> 'duplicado'
      window w as (partition by t.user_id, t.bank, t.booking_date, t.amount,
                                upper(regexp_replace(trim(t.concepto), '\s+', ' ', 'g')))
    )
    select id, clase from g where orden > reales
  loop
    delete from public.expenses where bank_transaction_id = r.id;
    if found then n_gastos := n_gastos + 1; end if;
    delete from public.incomes where bank_transaction_id = r.id;
    if found then n_ingresos := n_ingresos + 1; end if;
    if r.clase = 'traspaso' then
      raise notice 'Traspaso duplicado % : revisar «Apartado a ahorro» de ese mes', r.id;
    end if;
    update public.bank_transactions
       set clase = 'duplicado', reviewed = true, procesado_at = coalesce(procesado_at, now())
     where id = r.id;
    n_marcados := n_marcados + 1;
  end loop;
  raise notice 'Duplicados marcados: %, gastos quitados: %, ingresos quitados: %', n_marcados, n_gastos, n_ingresos;
end $$;
