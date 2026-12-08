-- Parcelas anteriores ao cadastro (pedido da Milena, 2026-12-08). Compra parcelada no cartão de crédito
-- registrada no meio (parcela atual k) passa a ter as parcelas 1..k-1 nas faturas passadas, já quitadas:
-- aparecem nas listas e no detalhe, mas ficam fora do que se deve (invoice_totals, e com isso fatura a pagar,
-- limite usado, Repassar, A receber e acertos). Compra no crédito não mexe no saldo (só o pagamento da fatura).
alter table public.transactions add column settled_before boolean not null default false;

create or replace view public.invoice_totals with (security_invoker = true) as
select wallet_id, invoice_ref, assigned_to,
       sum(amount)::bigint as total,
       count(*)::integer as purchases,
       coalesce(sum(amount) filter (where prepaid_by is not null), 0)::bigint as prepaid,
       coalesce(sum(amount) filter (where bill_id is not null and prepaid_by is null
         and date > (now() at time zone 'America/Sao_Paulo')::date), 0)::bigint as scheduled
from public.transactions t
where type = 'expense' and status = 'confirmed' and invoice_ref is not null and not settled_before
group by wallet_id, invoice_ref, assigned_to;

CREATE OR REPLACE FUNCTION private.transactions_before_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_old_owner uuid;
  v_rpc boolean := coalesce(current_setting('troco.shared', true), '') = 'on';
  v_free text[] := array['place', 'description', 'category_id', 'source_data', 'updated_at'];
begin
  if tg_op in ('UPDATE', 'DELETE') and v_uid is not null then
    v_old_owner := private.wallet_owner(old.wallet_id);
    -- ATR-6: depois do fechamento, só o titular altera compras do cartão.
    if v_old_owner is distinct from v_uid
       and not old.settled_before
       and old.invoice_ref is not null
       and private.invoice_closing_date(old.wallet_id, old.invoice_ref) < private.today_br()
       and (tg_op = 'DELETE'
            or (to_jsonb(new) - v_free) is distinct from (to_jsonb(old) - v_free)
            or (coalesce(new.source_data, '{}'::jsonb) - 'items') is distinct from (coalesce(old.source_data, '{}'::jsonb) - 'items')) then
      raise exception 'Fatura já fechou. Só o titular do cartão pode alterar esta compra.';
    end if;
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.shared_payment_id is not null and v_uid is not null and not v_rpc then
    if tg_op = 'DELETE' then
      -- exclusão em cascata (Pix excluído, conta excluída) passa; a parte sozinha não
      if exists (select 1 from public.shared_payments sp where sp.id = old.shared_payment_id)
         and exists (select 1 from auth.users u where u.id = old.assigned_to) then
        raise exception 'Este gasto é parte de um Pix dividido. Exclua o Pix em Cartões.';
      end if;
    elsif new.amount <> old.amount or new.date <> old.date or new.type <> old.type or new.status <> old.status
          or new.assigned_to is distinct from old.assigned_to
          or new.shared_payment_id is distinct from old.shared_payment_id
          or (new.paid_by is distinct from old.paid_by and new.paid_by is not null) then
      raise exception 'Parte de Pix dividido: para mudar valor, data ou pessoas, exclua o Pix em Cartões e registre de novo.';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  new.created_by := coalesce(new.created_by, v_uid);
  new.assigned_to := coalesce(new.assigned_to, new.created_by);

  if new.status = 'confirmed' and new.type <> 'income' and new.wallet_id is null
     and new.shared_payment_id is null and tg_op = 'INSERT' then
    raise exception 'Escolha a carteira.';
  end if;

  -- Compra no crédito: calcula a fatura. Pagamento de fatura mantém a referência informada.
  if new.type = 'expense' then
    new.invoice_ref := private.invoice_ref_for(new.wallet_id, new.date);
  elsif new.type not in ('invoice_payment', 'settlement_payment') then
    new.invoice_ref := null;
  end if;

  -- ATR-3: reatribuição só com fatura em aberto.
  if tg_op = 'UPDATE' and new.assigned_to is distinct from old.assigned_to
     and not old.settled_before
     and old.invoice_ref is not null and private.invoice_is_paid(old.wallet_id, old.invoice_ref) then
    raise exception 'Fatura já quitada. Não dá para mudar de quem é a compra.';
  end if;

  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.assign_purchase(p_transaction uuid, p_user uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  t public.transactions;
  v_count integer;
begin
  select * into t from public.transactions where id = p_transaction;
  if t.id is null then raise exception 'Compra não encontrada.'; end if;
  if private.wallet_owner(t.wallet_id) is distinct from auth.uid() then
    raise exception 'Só o titular do cartão define de quem é a compra.';
  end if;

  update public.transactions x set assigned_to = p_user
  where (x.id = t.id or (t.installment_group_id is not null and x.installment_group_id = t.installment_group_id))
    and x.wallet_id = t.wallet_id
    and (x.settled_before or x.invoice_ref is null or not private.invoice_is_paid(x.wallet_id, x.invoice_ref));
  get diagnostics v_count = row_count;
  return v_count;
end $function$;

CREATE OR REPLACE FUNCTION private.notify_card_purchase()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  w public.wallets;
  v_name text;
begin
  if new.type <> 'expense' or new.status <> 'confirmed' or new.wallet_id is null then return new; end if;
  if new.installment_n is not null and new.installment_n > 1 then return new; end if;
  if new.settled_before then return new; end if;
  select * into w from public.wallets where id = new.wallet_id;
  if w.id is null or new.created_by is null or w.owner_id = new.created_by or w.owner_id = auth.uid() then return new; end if;
  select name into v_name from public.profiles where id = new.created_by;
  insert into public.notification_queue (user_id, kind, title, body, url)
  values (w.owner_id, 'family_events', 'Compra no seu cartão',
          coalesce(v_name, 'Um membro') || ' registrou ' || private.brl(
            case when new.installments_total is not null
                 then (select total_amount from public.installment_groups where id = new.installment_group_id)
                 else new.amount end)
          || coalesce(' em ' || new.place, '') || ' no ' || w.name,
          '/cards/' || w.id);
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.create_installment_purchase(p_wallet uuid, p_category uuid, p_total bigint, p_installments integer, p_first_date date, p_place text DEFAULT NULL::text, p_description text DEFAULT NULL::text, p_source text DEFAULT 'manual'::text, p_status text DEFAULT 'confirmed'::text, p_start integer DEFAULT 1)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_group uuid;
  v_base bigint;
  v_rest bigint;
  n integer;
  v_credit boolean := private.wallet_is_credit(p_wallet);
begin
  if p_installments < 1 then raise exception 'Número de parcelas inválido.'; end if;
  if p_start < 1 or p_start > p_installments then raise exception 'Parcela atual inválida.'; end if;
  insert into public.installment_groups (wallet_id, description, total_amount, installments_total, first_date)
  values (p_wallet, coalesce(p_description, p_place, ''), p_total, p_installments, p_first_date)
  returning id into v_group;

  v_base := p_total / p_installments;
  v_rest := p_total - v_base * p_installments;
  for n in (case when v_credit then 1 else p_start end)..p_installments loop
    insert into public.transactions
      (type, amount, date, category_id, wallet_id, place, description,
       installment_group_id, installment_n, installments_total, source, status, settled_before)
    values
      ('expense', v_base + case when n = 1 then v_rest else 0 end,
       (p_first_date + make_interval(months => n - 1))::date,
       p_category, p_wallet, p_place, p_description, v_group, n, p_installments, p_source, p_status, n < p_start);
  end loop;
  return v_group;
end $function$;

CREATE OR REPLACE FUNCTION public.resolve_card_pending(p_transaction uuid, p_wallet uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  t public.transactions;
  v_n integer;
  v_start integer;
  v_total bigint;
  v_base bigint;
  v_rest bigint;
  v_group uuid;
  k integer;
  v_data jsonb;
begin
  select * into t from public.transactions where id = p_transaction for update;
  if not found or t.status <> 'pending' or t.holder_id is null then
    raise exception 'Esta compra não está esperando o cartão.';
  end if;
  if t.holder_id <> v_uid then raise exception 'Só o titular escolhe o cartão.'; end if;
  if private.wallet_owner(p_wallet) is distinct from v_uid then raise exception 'Escolha um cartão seu.'; end if;
  if not private.has_wallet_access(p_wallet, t.assigned_to) then
    raise exception 'Este cartão não está compartilhado com quem fez a compra.';
  end if;

  v_n := greatest(coalesce((t.source_data->>'installments')::integer, 1), 1);
  v_start := least(greatest(coalesce((t.source_data->>'current_installment')::integer, 1), 1), v_n);
  v_total := case when coalesce((t.source_data->>'amount_is_installment')::boolean, false) then t.amount * v_n else t.amount end;
  v_data := coalesce(t.source_data, '{}'::jsonb) - 'card_unknown' - 'installments' - 'current_installment' - 'amount_is_installment';

  if v_n > 1 then
    insert into public.installment_groups (wallet_id, description, total_amount, installments_total, first_date)
    values (p_wallet, coalesce(t.place, ''), v_total, v_n, t.date)
    returning id into v_group;
  end if;

  v_base := v_total / v_n;
  v_rest := v_total - v_base * v_n;
  for k in 1..v_n loop
    insert into public.transactions
      (type, amount, date, category_id, wallet_id, place, description, created_by, assigned_to,
       installment_group_id, installment_n, installments_total, source, status, source_data, settled_before)
    values
      ('expense', v_base + case when k = 1 then v_rest else 0 end,
       (t.date + make_interval(months => k - 1))::date,
       t.category_id, p_wallet, t.place, t.description, t.created_by, t.assigned_to,
       v_group, case when v_n > 1 then k end, case when v_n > 1 then v_n end, t.source, 'confirmed', v_data, k < v_start);
  end loop;

  delete from public.transactions where id = t.id;

  if t.assigned_to <> v_uid then
    insert into public.notification_queue (user_id, kind, title, body, url)
    values (t.assigned_to, 'family_events', 'Cartão definido',
            coalesce((select name from public.profiles where id = v_uid), 'O titular') || ' lançou '
              || private.brl(t.amount) || coalesce(' em ' || t.place, '') || ' no '
              || (select name from public.wallets where id = p_wallet),
            '/transactions');
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.purchase_info(p_transaction uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with ids as (select unnest(private.purchase_ids(p_transaction)) id),
  x as (select t.* from public.transactions t join ids using (id)),
  g as (select distinct installment_group_id id from x where installment_group_id is not null)
  select jsonb_build_object(
    'rows', (select count(*) from x),
    'total', coalesce((select sum(ig.total_amount) from public.installment_groups ig join g using (id)), (select sum(amount) from x)),
    'installments', (select max(installments_total) from x),
    'first_date', (select min(ig.first_date) from public.installment_groups ig join g using (id)),
    'start', coalesce((select min(installment_n) from x where not settled_before), (select min(installment_n) from x)),
    'owners', (select jsonb_agg(distinct assigned_to) from x)
  )
$function$;

create or replace function public.split_purchase(p_transaction uuid, p_parts jsonb, p_items jsonb default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  t public.transactions;
  r public.transactions;
  v_uid uuid := auth.uid();
  v_psum bigint;
  v_keeper uuid;
  v_part jsonb;
  v_user uuid;
  v_share bigint;
  v_left bigint;
  v_card text;
  v_groups jsonb := '{}'::jsonb;
  v_group uuid;
  v_items jsonb;
  v_total bigint;
  v_parts jsonb;
  v_others bigint;
  v_ids uuid[] := '{}';
  v_sched jsonb;
  n integer := 0;
begin
  select * into t from public.transactions where id = p_transaction;
  if t.id is null then raise exception 'Compra não encontrada.'; end if;
  if private.wallet_owner(t.wallet_id) is distinct from v_uid and t.assigned_to is distinct from v_uid then
    raise exception 'Só quem fez a compra ou o titular do cartão divide.';
  end if;
  if t.type <> 'expense' or not private.wallet_is_credit(t.wallet_id) then
    raise exception 'Só dá para dividir compra no cartão de crédito.';
  end if;
  if jsonb_array_length(p_parts) < 2 then raise exception 'Escolha pelo menos duas pessoas.'; end if;
  select sum((x->>'amount')::bigint) into v_psum from jsonb_array_elements(p_parts) x;
  if coalesce(v_psum, 0) <= 0 then raise exception 'Informe as partes.'; end if;

  for v_part in select * from jsonb_array_elements(p_parts) loop
    v_user := (v_part->>'user_id')::uuid;
    if (v_part->>'amount')::bigint < 0 then raise exception 'Parte com valor inválido.'; end if;
    if not private.can_hold_purchase(t.wallet_id, v_user) then
      raise exception 'Pessoa sem acesso ao cartão.';
    end if;
  end loop;

  -- quem fica com o lançamento original: quem divide, se tiver parte; senão a primeira pessoa com parte
  select (x->>'user_id')::uuid into v_keeper from jsonb_array_elements(p_parts) x
   where (x->>'amount')::bigint > 0
   order by ((x->>'user_id')::uuid = v_uid) desc limit 1;

  -- total da compra inteira (para a parcelada, o total da compra parcelada, também quando começa numa parcela do meio)
  v_total := case when t.installment_group_id is null then t.amount
    else coalesce((select g.total_amount from public.installment_groups g where g.id = t.installment_group_id),
                  (select sum(amount) from public.transactions where installment_group_id = t.installment_group_id)) end;

  select name into v_card from public.wallets where id = t.wallet_id;

  -- divisão da compra inteira (quanto fica para cada pessoa), guardada em todas as partes
  select coalesce(sum(v_total * (x->>'amount')::bigint / v_psum), 0) into v_others
    from jsonb_array_elements(p_parts) x where (x->>'user_id')::uuid <> v_keeper;
  select jsonb_agg(jsonb_build_object('user_id', x->>'user_id',
           'amount', case when (x->>'user_id')::uuid = v_keeper then v_total - v_others
                          else v_total * (x->>'amount')::bigint / v_psum end))
    into v_parts from jsonb_array_elements(p_parts) x where (x->>'amount')::bigint > 0;

  for r in
    select * from public.transactions x
    where (x.id = t.id or (t.installment_group_id is not null and x.installment_group_id = t.installment_group_id))
      and x.wallet_id = t.wallet_id and x.prepaid_by is null
      and (x.settled_before or x.invoice_ref is null or not private.invoice_is_paid(x.wallet_id, x.invoice_ref))
    order by x.installment_n nulls first
  loop
    v_ids := v_ids || r.id;
    v_left := r.amount;
    for v_part in select * from jsonb_array_elements(p_parts) loop
      v_user := (v_part->>'user_id')::uuid;
      continue when v_user = v_keeper or (v_part->>'amount')::bigint = 0;
      v_share := r.amount * (v_part->>'amount')::bigint / v_psum;
      continue when v_share <= 0;
      v_left := v_left - v_share;
      -- todos os itens para todo mundo (compra feita em conjunto), cada um com o dono
      v_items := coalesce(p_items, '[]'::jsonb);
      -- parcelada: cada pessoa ganha a própria compra parcelada (mesmo número de parcelas)
      v_group := null;
      if r.installment_group_id is not null then
        v_group := (v_groups->>v_user::text)::uuid;
        if v_group is null then
          insert into public.installment_groups (wallet_id, description, total_amount, installments_total, first_date)
          select g.wallet_id, g.description, v_total * (v_part->>'amount')::bigint / v_psum, g.installments_total, g.first_date
            from public.installment_groups g where g.id = r.installment_group_id
          returning id into v_group;
          v_groups := v_groups || jsonb_build_object(v_user::text, v_group);
        end if;
      end if;
      insert into public.transactions (type, amount, date, wallet_id, category_id, place, description,
        created_by, assigned_to, installment_group_id, installment_n, installments_total, source, settled_before, source_data)
      values ('expense', v_share, r.date, r.wallet_id, case when v_user = v_uid then r.category_id end, r.place, r.description,
        v_uid, v_user, v_group, r.installment_n, r.installments_total, r.source, r.settled_before,
        jsonb_build_object('split_of', r.id, 'split_total', r.amount, 'items', v_items, 'split_parts', v_parts)
          || case when r.source_data ? 'discount' then jsonb_build_object('discount', r.source_data->'discount') else '{}'::jsonb end);
      if r.id = t.id and v_user <> v_uid then
        insert into public.notification_queue (user_id, kind, title, body, url)
        values (v_user, 'family_events', 'Parte de uma compra para você',
                private.brl(v_total * (v_part->>'amount')::bigint / v_psum) || coalesce(' em ' || t.place, '') || ' no ' || v_card,
                '/cards/' || t.wallet_id);
      end if;
      n := n + 1;
    end loop;

    v_items := p_items;
    update public.transactions set amount = v_left, assigned_to = v_keeper,
      category_id = case when v_keeper = v_uid or v_keeper = r.assigned_to then r.category_id end,
      source_data = coalesce(source_data, '{}'::jsonb) || jsonb_build_object('split_total', r.amount, 'split_parts', v_parts)
                    || case when v_items is null then '{}'::jsonb else jsonb_build_object('items', v_items) end
    where id = r.id;
    n := n + 1;
  end loop;

  -- divisão de cada parcela (mês a mês), igual em todas as partes
  with x as (
    select * from public.transactions
    where id = any(v_ids) or (source_data->>'split_of')::uuid = any(v_ids)
  ), m as (
    select installment_n, min(date) as date,
           jsonb_agg(jsonb_build_object('user_id', assigned_to, 'amount', amount) order by assigned_to) as parts
    from x group by installment_n
  )
  select jsonb_agg(jsonb_build_object('n', installment_n, 'date', date, 'parts', parts) order by installment_n nulls first)
    into v_sched from m;
  update public.transactions set source_data = source_data || jsonb_build_object('split_schedule', v_sched)
    where id = any(v_ids) or (source_data->>'split_of')::uuid = any(v_ids);

  if t.installment_group_id is not null then
    update public.installment_groups set total_amount = v_total - coalesce((
      select sum(g.total_amount) from public.installment_groups g
      where g.id in (select (value)::uuid from jsonb_each_text(v_groups))), 0)
    where id = t.installment_group_id;
  end if;
  return n;
end $$;

CREATE OR REPLACE FUNCTION private.transactions_refresh_closings()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_current date := private.month_start(private.today_br());
  r record;
begin
  -- parcela quitada antes do cadastro: compra no crédito, não mexe no caixa nem nos fechamentos
  if (tg_op = 'INSERT' and new.settled_before) or (tg_op = 'DELETE' and old.settled_before)
     or (tg_op = 'UPDATE' and old.settled_before and new.settled_before) then
    return null;
  end if;
  for r in
    select distinct x.uid, x.d from (
      select old.assigned_to as uid, old.date as d where tg_op in ('UPDATE', 'DELETE')
      union all
      select old.paid_by, old.date where tg_op in ('UPDATE', 'DELETE') and old.paid_by is not null
      union all
      select new.assigned_to, new.date where tg_op in ('INSERT', 'UPDATE')
      union all
      select new.paid_by, new.date where tg_op in ('INSERT', 'UPDATE') and new.paid_by is not null
    ) x
  loop
    if r.d < v_current and exists (
      select 1 from public.monthly_closings where user_id = r.uid and ref_month >= private.month_start(r.d)
    ) then
      perform private.close_months_from(r.uid, r.d);
    end if;
  end loop;
  return null;
end $function$;

-- Lança as parcelas anteriores das compras parceladas no crédito que já existem, já quitadas.
-- Compra dividida: cada pessoa ganha as parcelas anteriores da própria parte (split_of na parcela
-- original do mesmo número), e a divisão mês a mês (split_schedule e split_total) é refeita.
do $$
declare
  g record;
  p record;
  r0 public.transactions;
  p0 public.transactions;
  v_first date;
  v_amt bigint;
  v_new uuid;
  v_keep jsonb;
  v_ids uuid[];
  v_sched jsonb;
  k integer;
begin
  for g in
    select t.installment_group_id gid, min(t.installment_n) s, max(t.installments_total) tot,
           bool_or(jsonb_typeof(t.source_data->'split_parts') = 'array') split
    from public.transactions t join public.wallets w on w.id = t.wallet_id and w.type = 'credit'
    where t.installment_group_id is not null and t.installment_n is not null
    group by 1
    having min(t.installment_n) > 1 and not bool_or(t.source_data ? 'split_of')
  loop
    select * into r0 from public.transactions where installment_group_id = g.gid order by installment_n limit 1;
    select first_date into v_first from public.installment_groups where id = g.gid;
    v_first := coalesce(v_first, (r0.date - make_interval(months => g.s - 1))::date);
    v_keep := '{}'::jsonb;
    for k in 1..g.s - 1 loop
      v_amt := r0.amount;
      if k = 1 then
        select case when ig.total_amount - r0.amount * (g.tot - 1) between r0.amount and r0.amount + g.tot
                    then ig.total_amount - r0.amount * (g.tot - 1) else r0.amount end
          into v_amt from public.installment_groups ig where ig.id = g.gid;
        v_amt := coalesce(v_amt, r0.amount);
      end if;
      insert into public.transactions (type, amount, date, category_id, wallet_id, place, description,
        created_by, assigned_to, installment_group_id, installment_n, installments_total, source, status,
        source_data, receipt_path, settled_before)
      values ('expense', v_amt, (v_first + make_interval(months => k - 1))::date, r0.category_id, r0.wallet_id,
        r0.place, r0.description, r0.created_by, r0.assigned_to, g.gid, k, r0.installments_total, r0.source,
        r0.status, case when r0.source_data is null then null else r0.source_data - 'split_schedule' - 'split_total' end,
        r0.receipt_path, true)
      returning id into v_new;
      v_keep := v_keep || jsonb_build_object(k::text, v_new);
    end loop;

    if g.split then
      -- partes de outras pessoas: um grupo por pessoa, ligado às parcelas originais
      for p in
        select distinct x.installment_group_id pgid from public.transactions x
        join public.transactions o on o.id = (x.source_data->>'split_of')::uuid
        where o.installment_group_id = g.gid and x.installment_group_id is not null
      loop
        select * into p0 from public.transactions where installment_group_id = p.pgid order by installment_n limit 1;
        continue when p0.installment_n <> g.s;
        for k in 1..g.s - 1 loop
          insert into public.transactions (type, amount, date, category_id, wallet_id, place, description,
            created_by, assigned_to, installment_group_id, installment_n, installments_total, source, status,
            source_data, settled_before)
          values ('expense', p0.amount, (v_first + make_interval(months => k - 1))::date, p0.category_id, p0.wallet_id,
            p0.place, p0.description, p0.created_by, p0.assigned_to, p.pgid, k, p0.installments_total, p0.source,
            p0.status, (p0.source_data - 'split_schedule' - 'split_total') || jsonb_build_object('split_of', v_keep->>k::text), true);
        end loop;
      end loop;

      -- divisão de cada parcela, de novo, em todas as partes
      select array_agg(id) into v_ids from public.transactions where installment_group_id = g.gid;
      update public.transactions x set source_data = x.source_data || jsonb_build_object('split_total',
          (select sum(y.amount) from public.transactions y
            where (y.id = any(v_ids) or (y.source_data->>'split_of')::uuid = any(v_ids)) and y.installment_n = x.installment_n))
        where x.id = any(v_ids) or (x.source_data->>'split_of')::uuid = any(v_ids);
      with x as (
        select * from public.transactions where id = any(v_ids) or (source_data->>'split_of')::uuid = any(v_ids)
      ), m as (
        select installment_n, min(date) as date,
               jsonb_agg(jsonb_build_object('user_id', assigned_to, 'amount', amount) order by assigned_to) as parts
        from x group by installment_n
      )
      select jsonb_agg(jsonb_build_object('n', installment_n, 'date', date, 'parts', parts) order by installment_n nulls first)
        into v_sched from m;
      update public.transactions set source_data = source_data || jsonb_build_object('split_schedule', v_sched)
        where id = any(v_ids) or (source_data->>'split_of')::uuid = any(v_ids);
    end if;
  end loop;
end $$;
