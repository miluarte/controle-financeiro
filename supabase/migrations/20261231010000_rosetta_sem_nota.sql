-- Rosetta CRC sem o aviso de nota fiscal (pedido da Milena, 2026-12-09).
update public.categories set spend_caps = null
where parent_id is null and type = 'expense' and name = 'Rosetta CRC';
