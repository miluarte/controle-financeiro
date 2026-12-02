-- Quem tem a compra (assigned_to) num cartão de outra pessoa pode mudar local, itens e a própria
-- categoria, mesmo que a compra tenha sido lançada pelo titular e a fatura já tenha fechado.
-- Valor, data, cartão, parcelas e dono continuam só com o titular.

-- 1) update_purchase_info roda como definer, com a permissão conferida aqui:
--    titular do cartão, quem lançou a compra ou quem tem uma parte dela.
create or replace function public.update_purchase_info(p_transaction uuid, p_place text, p_category uuid, p_items jsonb)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ids uuid[] := private.purchase_ids(p_transaction);
  v_owner uuid := (select assigned_to from public.transactions where id = p_transaction);
  v_holder boolean;
begin
  if v_uid is null or not exists (select 1 from public.transactions where id = any(v_ids)) then
    raise exception 'Compra não encontrada.';
  end if;
  v_holder := exists (select 1 from public.transactions
                      where id = any(v_ids) and private.wallet_owner(wallet_id) = v_uid);
  if not v_holder and not exists (select 1 from public.transactions
                                  where id = any(v_ids) and (assigned_to = v_uid or created_by = v_uid)) then
    raise exception 'Sem permissão para alterar esta compra.';
  end if;

  update public.transactions set place = p_place,
    source_data = case when p_items is null then source_data
                       else coalesce(source_data, '{}'::jsonb) || jsonb_build_object('items', p_items) end
    where id = any(v_ids);
  -- categoria é de cada pessoa: muda a do dono do lançamento, só pelo próprio dono ou pelo titular
  if v_holder or v_owner = v_uid then
    update public.transactions set category_id = p_category
      where id = any(v_ids) and assigned_to = v_owner;
  end if;
end $$;

revoke execute on function public.update_purchase_info(uuid, text, uuid, jsonb) from public, anon;
grant execute on function public.update_purchase_info(uuid, text, uuid, jsonb) to authenticated;

-- 2) ATR-6: depois do fechamento, quem não é titular ainda pode mudar local, descrição,
--    categoria e itens (nada disso mexe na fatura). O resto continua bloqueado.
create or replace function private.transactions_before_write()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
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
     and old.invoice_ref is not null and private.invoice_is_paid(old.wallet_id, old.invoice_ref) then
    raise exception 'Fatura já quitada. Não dá para mudar de quem é a compra.';
  end if;

  return new;
end $function$;
