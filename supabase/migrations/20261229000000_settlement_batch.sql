-- Acerto do total com uma pessoa (2026-12-09, pedido da Milena): um pagamento só cobre várias faturas
-- (cartões da pessoa) e gastos divididos (Pix que ela pagou). Cada fatura ou Pix ganha o seu acerto,
-- todos ligados pelo mesmo batch_id e pelo mesmo lançamento de saída de quem pagou.
-- Confirmar, recusar ou cancelar um acerto do lote vale para o lote inteiro.

alter table public.settlements add column batch_id uuid;
create index settlements_batch_idx on public.settlements (batch_id) where batch_id is not null;

-- p_items: [{"wallet": id, "ref": "AAAA-MM-01", "amount": centavos}] ou [{"shared": id, "amount": centavos}]
create or replace function public.report_person_settlement(
  p_holder uuid, p_items jsonb, p_from_wallet uuid, p_date date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_paid date := coalesce(p_date, private.today_br());
  v_batch uuid := gen_random_uuid();
  v_guest boolean;
  v_sum bigint := 0;
  v_tx uuid;
  v_name text;
  v_holder_name text;
  it jsonb;
  v_amount bigint;
  v_wallet uuid;
  v_ref date;
  v_shared uuid;
  v_total bigint;
  v_done bigint;
  v_count int := 0;
begin
  if v_uid is null then raise exception 'Não autenticado'; end if;
  if p_holder is null or p_holder = v_uid then raise exception 'Pessoa inválida para acerto.'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Nada para acertar.';
  end if;
  if v_paid > private.today_br() then raise exception 'A data do pagamento não pode ser no futuro.'; end if;
  if private.wallet_owner(p_from_wallet) is distinct from v_uid or private.wallet_is_credit(p_from_wallet) then
    raise exception 'Escolha uma carteira sua (Pix, débito ou dinheiro).';
  end if;

  select coalesce(sum((x->>'amount')::bigint), 0) into v_sum from jsonb_array_elements(p_items) x;
  if v_sum <= 0 then raise exception 'Informe o valor.'; end if;

  select name into v_holder_name from public.profiles where id = p_holder;
  select coalesce(is_guest, false) into v_guest from public.profiles where id = p_holder;

  -- um lançamento de saída só, com o valor pago
  insert into public.transactions (type, amount, date, wallet_id, description, created_by, assigned_to)
  values ('settlement_payment', v_sum, v_paid, p_from_wallet, 'Acerto com ' || coalesce(v_holder_name, 'família'), v_uid, v_uid)
  returning id into v_tx;

  for it in select * from jsonb_array_elements(p_items) loop
    v_amount := (it->>'amount')::bigint;
    if v_amount is null or v_amount <= 0 then raise exception 'Valor inválido no acerto.'; end if;
    v_count := v_count + 1;

    if it ? 'shared' then
      v_shared := (it->>'shared')::uuid;
      if not exists (select 1 from public.shared_payments where id = v_shared and payer_id = p_holder) then
        raise exception 'Gasto dividido inválido para acerto.';
      end if;
      perform pg_advisory_xact_lock(hashtext(v_shared::text || v_uid::text));
      if exists (select 1 from public.settlements
                 where shared_payment_id = v_shared and debtor_id = v_uid and status = 'reported') then
        raise exception 'Um dos gastos já tem acerto aguardando confirmação.';
      end if;
      select coalesce(sum(amount), 0) into v_total from public.transactions
       where shared_payment_id = v_shared and assigned_to = v_uid and type = 'expense' and status = 'confirmed';
      select coalesce(sum(amount), 0) into v_done from public.settlements
       where shared_payment_id = v_shared and debtor_id = v_uid and status in ('confirmed', 'reported');
      if v_amount > v_total - v_done then raise exception 'O valor passa do que falta acertar.'; end if;

      insert into public.settlements (wallet_id, debtor_id, holder_id, invoice_ref, shared_payment_id, amount, status,
                                      reported_at, confirmed_at, debtor_transaction_id, paid_on, batch_id)
      values (null, v_uid, p_holder, null, v_shared, v_amount, case when v_guest then 'confirmed' else 'reported' end,
              now(), case when v_guest then now() end, v_tx, v_paid, v_batch);
    else
      v_wallet := (it->>'wallet')::uuid;
      v_ref := private.month_start((it->>'ref')::date);
      if private.wallet_owner(v_wallet) is distinct from p_holder then raise exception 'Cartão inválido para acerto.'; end if;
      perform pg_advisory_xact_lock(hashtext(v_wallet::text || v_uid::text));
      if exists (select 1 from public.settlements
                 where wallet_id = v_wallet and invoice_ref = v_ref and debtor_id = v_uid and status = 'reported') then
        raise exception 'Uma das faturas já tem acerto aguardando confirmação.';
      end if;
      select coalesce(sum(total), 0) into v_total from public.invoice_totals
       where wallet_id = v_wallet and invoice_ref = v_ref and assigned_to = v_uid;
      select coalesce(sum(amount), 0) into v_done from public.settlements
       where wallet_id = v_wallet and invoice_ref = v_ref and debtor_id = v_uid and status in ('confirmed', 'reported');
      if v_amount > v_total - v_done then raise exception 'O valor passa do que falta acertar.'; end if;

      insert into public.settlements (wallet_id, debtor_id, holder_id, invoice_ref, amount, status,
                                      reported_at, confirmed_at, debtor_transaction_id, paid_on, batch_id)
      values (v_wallet, v_uid, p_holder, v_ref, v_amount, case when v_guest then 'confirmed' else 'reported' end,
              now(), case when v_guest then now() end, v_tx, v_paid, v_batch);
    end if;
  end loop;

  if not v_guest then
    select name into v_name from public.profiles where id = v_uid;
    insert into public.notification_queue (user_id, kind, title, body, url)
    values (p_holder, 'family_events', 'Pagamento para confirmar',
            coalesce(v_name, 'Alguém') || ' informou que pagou ' || private.brl(v_sum) || ' em ' || to_char(v_paid, 'DD/MM')
              || case when v_count > 1 then ' (' || v_count || ' faturas e gastos)' else '' end,
            '/cards/pessoa/' || v_uid);
  end if;
  return v_batch;
end $$;

-- Confirmar: um acerto de lote confirma o lote inteiro, com uma receita só (Reembolso).
create or replace function public.confirm_settlement(p_settlement uuid, p_to_wallet uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  s public.settlements;
  v_tx uuid;
  v_name text;
  v_amount bigint;
begin
  select * into s from public.settlements where id = p_settlement;
  if s.id is null or s.holder_id is distinct from v_uid then raise exception 'Acerto não encontrado.'; end if;
  if s.status <> 'reported' then raise exception 'Este acerto já foi tratado.'; end if;
  if private.wallet_owner(p_to_wallet) is distinct from v_uid or private.wallet_is_credit(p_to_wallet) then
    raise exception 'Escolha uma carteira sua para receber.';
  end if;

  select coalesce(sum(amount), 0) into v_amount from public.settlements
   where status = 'reported' and (id = s.id or (s.batch_id is not null and batch_id = s.batch_id));

  select name into v_name from public.profiles where id = s.debtor_id;
  insert into public.transactions (type, amount, date, wallet_id, category_id, description, created_by, assigned_to)
  values ('income', v_amount, coalesce(s.paid_on, private.today_br()), p_to_wallet,
          (select id from public.categories where type = 'income' and name = 'Reembolso' limit 1),
          'Acerto de ' || coalesce(v_name, 'membro'), v_uid, v_uid)
  returning id into v_tx;

  update public.settlements set status = 'confirmed', confirmed_at = now(), holder_transaction_id = v_tx
   where status = 'reported' and (id = s.id or (s.batch_id is not null and batch_id = s.batch_id));

  insert into public.notification_queue (user_id, kind, title, body, url)
  values (s.debtor_id, 'family_events', 'Pagamento confirmado',
          'Seu acerto de ' || private.brl(v_amount) || ' foi confirmado.',
          case when s.batch_id is not null then '/cards/pessoa/' || s.holder_id
               else coalesce('/cards/' || s.wallet_id, '/cards/pessoa/' || s.holder_id) end);
end $$;

-- Recusar: o lote inteiro sai, com o lançamento de quem pagou.
create or replace function public.reject_settlement(p_settlement uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.settlements;
  v_amount bigint;
begin
  select * into s from public.settlements where id = p_settlement;
  if s.id is null or s.holder_id is distinct from auth.uid() then raise exception 'Acerto não encontrado.'; end if;
  if s.status <> 'reported' then raise exception 'Este acerto já foi tratado.'; end if;
  select coalesce(sum(amount), 0) into v_amount from public.settlements
   where status = 'reported' and (id = s.id or (s.batch_id is not null and batch_id = s.batch_id));
  delete from public.settlements
   where status = 'reported' and (id = s.id or (s.batch_id is not null and batch_id = s.batch_id));
  delete from public.transactions where id = s.debtor_transaction_id;
  insert into public.notification_queue (user_id, kind, title, body, url)
  values (s.debtor_id, 'family_events', 'Pagamento não confirmado',
          'O acerto de ' || private.brl(v_amount) || ' não foi confirmado. Fale com a pessoa.',
          case when s.batch_id is not null then '/cards/pessoa/' || s.holder_id
               else coalesce('/cards/' || s.wallet_id, '/cards/pessoa/' || s.holder_id) end);
end $$;

-- Cancelar (quem pagou, enquanto aguarda): o lote inteiro sai.
create or replace function public.cancel_settlement(p_settlement uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.settlements;
begin
  select * into s from public.settlements where id = p_settlement;
  if s.id is null or s.debtor_id is distinct from auth.uid() then raise exception 'Acerto não encontrado.'; end if;
  if s.status <> 'reported' then raise exception 'Este acerto já foi confirmado.'; end if;
  delete from public.settlements
   where status = 'reported' and (id = s.id or (s.batch_id is not null and batch_id = s.batch_id));
  delete from public.transactions where id = s.debtor_transaction_id;
end $$;

revoke execute on function public.report_person_settlement(uuid, jsonb, uuid, date) from public, anon;
grant execute on function public.report_person_settlement(uuid, jsonb, uuid, date) to authenticated;
