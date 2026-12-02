-- Cartões de outras pessoas em que eu tenho compras, mesmo sem o cartão compartilhado comigo.
-- Desde 2026-12-02 a titular pode lançar compra para qualquer pessoa da família; sem isto, o "Repassar"
-- de quem deve deixava de fora essas faturas e não batia com o "A receber" da titular.
create function public.debt_wallets()
returns table(id uuid, name text, type text, last4 text, finish text, closing_day smallint, due_day smallint, owner_id uuid, owner_name text)
language sql stable security definer set search_path = ''
as $$
  select w.id, w.name, w.type::text, w.last4, w.finish, w.closing_day, w.due_day, w.owner_id, p.name
  from public.wallets w
  join public.profiles p on p.id = w.owner_id
  where w.owner_id <> (select auth.uid())
    and exists (
      select 1 from public.transactions t
      where t.wallet_id = w.id and t.assigned_to = (select auth.uid())
        and t.type = 'expense' and t.status = 'confirmed' and t.invoice_ref is not null
    )
  order by p.name, w.name
$$;

revoke execute on function public.debt_wallets() from public, anon;
grant execute on function public.debt_wallets() to authenticated;
