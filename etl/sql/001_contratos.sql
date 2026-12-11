-- A tabela `contratos` daqui foi substituída por `contratos_pncp` (002_contratos_compacto.sql);
-- este arquivo continua valendo para unaccent, f_unaccent, municipios e os papéis.
-- Contratos das prefeituras publicados no PNCP (busca completa do site).
-- Aplicar uma vez no banco do Neon; o ETL só faz upsert nas tabelas.
create extension if not exists unaccent;

-- unaccent() não é IMMUTABLE e não pode entrar em coluna gerada; este invólucro fixa o dicionário.
create or replace function f_unaccent(text) returns text
  language sql immutable parallel safe strict
  as $$ select public.unaccent('public.unaccent'::regdictionary, $1) $$;

create table if not exists municipios (
  ibge integer primary key,
  nome text not null,
  uf char(2) not null,
  receita numeric(16, 2)            -- receita anual (reais) usada para marcar contrato suspeito
);

create table if not exists contratos (
  id text primary key,              -- numeroControlePNCP
  ibge integer not null,
  ano smallint not null,
  data_assinatura date,
  fornecedor_ni text not null,      -- CNPJ, ou CPF mascarado
  fornecedor_nome text not null,
  tipo_pessoa text,
  valor numeric(16, 2) not null,
  categoria text,
  objeto text,
  compra text,                      -- numeroControlePncpCompra (link para o PNCP)
  suspeito boolean not null default false
);

-- Texto de busca sem coluna gravada (economiza espaço no plano gratuito de 1 GB):
-- o índice GIN guarda a expressão, e a consulta do site usa a mesma função.
create or replace function public.contratos_texto(objeto text, fornecedor text) returns tsvector
  language sql immutable parallel safe
  as $$ select to_tsvector('portuguese'::regconfig, public.f_unaccent(coalesce(objeto, '') || ' ' || coalesce(fornecedor, ''))) $$;

create index if not exists contratos_ibge_valor on contratos (ibge, ano, valor desc);
create index if not exists contratos_fornecedor on contratos (fornecedor_ni, valor desc);
create index if not exists contratos_busca on contratos using gin (public.contratos_texto(objeto, fornecedor_nome));

-- Papéis criados no console do Neon: observa_etl grava (ETL) e observa_site só lê (site).
grant select, insert, update, delete on all tables in schema public to observa_etl;
grant select on all tables in schema public to observa_site;
alter default privileges in schema public grant select, insert, update, delete on tables to observa_etl;
alter default privileges in schema public grant select on tables to observa_site;
