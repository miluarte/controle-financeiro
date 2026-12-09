-- Acerto parcial seguido de outro (2026-12-09, pedido da Milena): uma fatura ou gasto dividido com acerto
-- aguardando confirmação aceita outro acerto para o que ainda falta. O limite continua sendo o total menos
-- o que já foi confirmado ou informado; some só a trava de "um acerto aguardando por fatura".

CREATE OR REPLACE FUNCTION public.report_person_settlement(p_holder uuid, p_items jsonb, p_from_wallet uuid, p_date date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION public.report_settlement(p_wallet uuid, p_invoice_ref date, p_amount bigint, p_from_wallet uuid, p_date date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_holder uuid := private.wallet_owner(p_wallet);
  v_ref date := private.month_start(p_invoice_ref);
  v_total bigint;
  v_done bigint;
  v_tx uuid;
  v_id uuid;
  v_name text;
  v_card text;
  v_paid date := coalesce(p_date, private.today_br());
begin
  if v_uid is null then raise exception 'Não autenticado'; end if;
  if v_holder is null or v_holder = v_uid then raise exception 'Cartão inválido para acerto.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Informe o valor.'; end if;
  if v_paid > private.today_br() then raise exception 'A data do pagamento não pode ser no futuro.'; end if;
  if private.wallet_owner(p_from_wallet) is distinct from v_uid or private.wallet_is_credit(p_from_wallet) then
    raise exception 'Escolha uma carteira sua (Pix, débito ou dinheiro).';
  end if;
  if not exists (select 1 from public.transactions
                 where wallet_id = p_wallet and assigned_to = v_uid and type = 'expense') then
    raise exception 'Você não tem compras neste cartão.';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_wallet::text || v_uid::text));
  select coalesce(sum(total), 0) into v_total from public.invoice_totals
   where wallet_id = p_wallet and invoice_ref = v_ref and assigned_to = v_uid;
  select coalesce(sum(amount), 0) into v_done from public.settlements
   where wallet_id = p_wallet and invoice_ref = v_ref and debtor_id = v_uid and status in ('confirmed', 'reported');
  if p_amount > v_total - v_done then
    if v_total - v_done <= 0 then raise exception 'Esta fatura já foi toda informada. Aguarde a confirmação.'; end if;
    raise exception 'Falta informar só %.', private.brl(v_total - v_done);
  end if;

  insert into public.transactions (type, amount, date, wallet_id, to_wallet_id, invoice_ref, description, created_by, assigned_to)
  values ('settlement_payment', p_amount, v_paid, p_from_wallet, null, v_ref,
          'Acerto de cartão', v_uid, v_uid)
  returning id into v_tx;

  insert into public.settlements (wallet_id, debtor_id, holder_id, invoice_ref, amount, status, reported_at, debtor_transaction_id, paid_on)
  values (p_wallet, v_uid, v_holder, v_ref, p_amount, 'reported', now(), v_tx, v_paid)
  returning id into v_id;

  select name into v_name from public.profiles where id = v_uid;
  select name into v_card from public.wallets where id = p_wallet;
  insert into public.notification_queue (user_id, kind, title, body, url)
  values (v_holder, 'family_events', 'Pagamento para confirmar',
          coalesce(v_name, 'Um membro') || ' informou que pagou ' || private.brl(p_amount) || ' em ' || to_char(v_paid, 'DD/MM') || ' da fatura do ' || v_card,
          '/cards/' || p_wallet);
  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.report_shared_settlement(p_shared uuid, p_amount bigint, p_from_wallet uuid, p_date date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  sp public.shared_payments;
  v_part bigint;
  v_done bigint;
  v_tx uuid;
  v_id uuid;
  v_name text;
  v_guest boolean;
  v_paid date := coalesce(p_date, private.today_br());
begin
  if v_uid is null then raise exception 'Não autenticado'; end if;
  select * into sp from public.shared_payments where id = p_shared;
  if sp.id is null or sp.payer_id = v_uid then raise exception 'Pix inválido para acerto.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Informe o valor.'; end if;
  if v_paid > private.today_br() then raise exception 'A data do pagamento não pode ser no futuro.'; end if;
  if private.wallet_owner(p_from_wallet) is distinct from v_uid or private.wallet_is_credit(p_from_wallet) then
    raise exception 'Escolha uma carteira sua (Pix, débito ou dinheiro).';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_shared::text || v_uid::text));
  select coalesce(sum(amount), 0) into v_part from public.transactions
   where shared_payment_id = p_shared and assigned_to = v_uid and type = 'expense' and status = 'confirmed';
  if v_part <= 0 then raise exception 'Você não tem parte neste Pix.'; end if;
  select coalesce(sum(amount), 0) into v_done from public.settlements
   where shared_payment_id = p_shared and debtor_id = v_uid and status in ('confirmed', 'reported');
  if p_amount > v_part - v_done then
    if v_part - v_done <= 0 then raise exception 'Sua parte deste Pix já foi toda informada.'; end if;
    raise exception 'Falta informar só %.', private.brl(v_part - v_done);
  end if;

  insert into public.transactions (type, amount, date, wallet_id, description, created_by, assigned_to)
  values ('settlement_payment', p_amount, v_paid, p_from_wallet, 'Acerto de Pix', v_uid, v_uid)
  returning id into v_tx;

  select coalesce(is_guest, false) into v_guest from public.profiles where id = sp.payer_id;
  insert into public.settlements (wallet_id, debtor_id, holder_id, invoice_ref, shared_payment_id, amount, status,
                                  reported_at, confirmed_at, debtor_transaction_id, paid_on)
  values (null, v_uid, sp.payer_id, null, p_shared, p_amount, case when v_guest then 'confirmed' else 'reported' end,
          now(), case when v_guest then now() end, v_tx, v_paid)
  returning id into v_id;

  if not v_guest then
    select name into v_name from public.profiles where id = v_uid;
    insert into public.notification_queue (user_id, kind, title, body, url)
    values (sp.payer_id, 'family_events', 'Pagamento para confirmar',
            coalesce(v_name, 'Alguém') || ' informou que pagou ' || private.brl(p_amount) || ' em ' || to_char(v_paid, 'DD/MM')
              || ' do Pix' || coalesce(' de ' || sp.place, ''),
            '/cards/pessoa/' || v_uid);
  end if;
  return v_id;
end $function$
;
