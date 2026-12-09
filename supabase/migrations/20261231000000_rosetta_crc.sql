-- Categoria Rosetta CRC (pedido da Milena, 2026-12-09): gastos do estudo clínico, reembolsados
-- só com nota fiscal. Cada categoria pode ter tetos de gasto (spend_caps), mostrados na escolha
-- da categoria e no formulário. Formato: [{label?, amount? (centavos), per?}].
alter table public.categories add column spend_caps jsonb;

-- Subcategorias com o mesmo nome em principais diferentes (ex.: Hospedagem em Lazer e em Rosetta CRC).
-- As RPCs de acerto procuram Reembolso pelo nome, e ele continua único.
alter table public.categories drop constraint categories_type_name_key;
alter table public.categories add constraint categories_type_parent_name_key
  unique nulls not distinct (type, parent_id, name);

insert into public.categories (type, name, icon, color, class, sort_order, active, spend_caps)
values ('expense', 'Rosetta CRC', 'stethoscope', 'cyan', 'essential', 0, true,
  '[{"label": "Reembolso só com nota fiscal"}]');

insert into public.categories (type, name, icon, color, class, sort_order, active, parent_id, spend_caps)
select 'expense', v.name, v.icon, 'cyan', 'essential', 0, true, p.id, v.caps::jsonb
from public.categories p,
  (values
    ('Hospedagem', 'building', '[{"label": "Diárias agendadas pela equipe"}]'),
    ('Alimentação', 'utensils', '[{"amount": 16000, "per": "dia por pessoa"}]'),
    ('Traslado', 'car', '[
      {"label": "Casa e aeroporto", "amount": 3000, "per": "trecho"},
      {"label": "Aeroporto de Natal e hotel", "amount": 10000, "per": "trecho"},
      {"label": "Hotel e centro de pesquisa", "amount": 3000, "per": "trecho"}]'),
    ('Passagem', 'plane', '[{"amount": 360000, "per": "pessoa, ida e volta"}]')
  ) as v(name, icon, caps)
where p.parent_id is null and p.type = 'expense' and p.name = 'Rosetta CRC';
