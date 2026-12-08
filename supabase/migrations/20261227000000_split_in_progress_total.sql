-- Divisão de compra parcelada em andamento (registrada a partir da parcela k): o total da compra
-- inteira vem da compra parcelada (installment_groups.total_amount), não da soma das parcelas
-- lançadas. Antes, a compra 3 de 4 ficava com metade do valor no detalhe (split_parts e totais).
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
      and (x.invoice_ref is null or not private.invoice_is_paid(x.wallet_id, x.invoice_ref))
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
        created_by, assigned_to, installment_group_id, installment_n, installments_total, source, source_data)
      values ('expense', v_share, r.date, r.wallet_id, case when v_user = v_uid then r.category_id end, r.place, r.description,
        v_uid, v_user, v_group, r.installment_n, r.installments_total, r.source,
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


-- Corrige as compras já divididas que começaram numa parcela do meio: as partes e os totais
-- foram calculados só com as parcelas lançadas. Leva à compra inteira na proporção.
with k as (
  select t.installment_group_id g, array_agg(t.id) ids,
         max(t.installments_total)::numeric / (max(t.installments_total) - min(t.installment_n) + 1) f,
         (array_agg(t.source_data->'split_parts'))[1] parts
  from public.transactions t
  where jsonb_typeof(t.source_data->'split_parts') = 'array' and t.installment_group_id is not null
    and t.source_data->>'split_of' is null
  group by 1
  having min(t.installment_n) > 1
     and (select sum((x->>'amount')::bigint) from jsonb_array_elements((array_agg(t.source_data->'split_parts'))[1]) x)
       = (select sum(y.amount) from public.transactions y
           where y.id = any(array_agg(t.id)) or (y.source_data->>'split_of')::uuid = any(array_agg(t.id)))
), n as (
  select k.g, k.ids,
         (select jsonb_agg(jsonb_build_object('user_id', x->>'user_id', 'amount', round((x->>'amount')::bigint * k.f)::bigint))
           from jsonb_array_elements(k.parts) x) parts
  from k
), rws as (
  select y.id, y.assigned_to, y.installment_group_id, n.parts
  from n join public.transactions y on y.id = any(n.ids) or (y.source_data->>'split_of')::uuid = any(n.ids)
), upd as (
  update public.transactions t set source_data = t.source_data || jsonb_build_object('split_parts', r.parts)
  from rws r where t.id = r.id
  returning t.id
)
update public.installment_groups ig
   set total_amount = (select (x->>'amount')::bigint from jsonb_array_elements(r.parts) x
                        where (x->>'user_id')::uuid = r.assigned_to)
  from (select distinct installment_group_id, assigned_to, parts from rws) r
 where ig.id = r.installment_group_id
   and exists (select 1 from jsonb_array_elements(r.parts) x where (x->>'user_id')::uuid = r.assigned_to);
