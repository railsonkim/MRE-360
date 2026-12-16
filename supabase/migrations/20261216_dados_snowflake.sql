-- MRE 360 · Base real do Snowflake no banco (Regional Sul)
-- Tabelas no schema "snowflake", que NÃO é exposto pela API REST do Supabase.
-- RLS ligado e sem políticas: nenhum usuário/anon lê direto. O site lê só pelo servidor,
-- chamando public.dados_snowflake(token) com o token secreto da env SNOWFLAKE_DADOS_TOKEN.
-- A carga é feita pelo dono do projeto (SQL direto / exportador), nunca pelo navegador.

create schema if not exists snowflake;
revoke all on schema snowflake from public, anon, authenticated;

-- Metadados da carga (geradoEm, dataBase, dias, regional) e o hash do token de leitura.
create table if not exists snowflake.meta (
  chave text primary key,
  valor text not null
);

-- Mapa de calor: contagens por município (últimos N dias).
create table if not exists snowflake.sinais (
  municipio text primary key,
  reclamacoes integer not null default 0,
  grandes_clientes integer not null default 0,
  anexo_iv integer not null default 0,
  anexo_iv_fora_prazo integer not null default 0
);

-- Anexo IV fechados: mês × município × serviço.
create table if not exists snowflake.anexo_iv_fechados (
  mes text not null,
  municipio text not null,
  servico text not null,
  total integer not null default 0,
  fora_prazo integer not null default 0,
  primary key (mes, municipio, servico)
);

-- Anexo IV pendentes (backlog): uma linha por nota, sem dados do cliente.
create table if not exists snowflake.anexo_iv_backlog (
  nota text primary key,
  municipio text not null,
  servico text not null,
  grupo text not null,
  status_ccs text not null,
  obra boolean not null default false,
  gerencia text not null,
  manutencao boolean not null default false,
  medida text,
  carteira text,
  giro text,
  abertura date,
  prazo date,
  dias_atraso integer not null default 0,
  fora_prazo boolean not null default false,
  valor_multa numeric(14, 2) not null default 0
);

alter table snowflake.meta enable row level security;
alter table snowflake.sinais enable row level security;
alter table snowflake.anexo_iv_fechados enable row level security;
alter table snowflake.anexo_iv_backlog enable row level security;
revoke all on all tables in schema snowflake from public, anon, authenticated;

-- Leitura para o servidor do site: devolve tudo em um JSON, só com o token certo.
create or replace function public.dados_snowflake(token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  esperado text;
begin
  select valor into esperado from snowflake.meta where chave = 'token_sha256';
  if esperado is null or token is null
     or encode(extensions.digest(token, 'sha256'), 'hex') <> esperado then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'meta', coalesce((select jsonb_object_agg(chave, valor) from snowflake.meta where chave <> 'token_sha256'), '{}'::jsonb),
    'sinais', coalesce((select jsonb_agg(to_jsonb(s) order by s.municipio) from snowflake.sinais s), '[]'::jsonb),
    'fechados', coalesce((select jsonb_agg(to_jsonb(f) order by f.mes, f.municipio, f.servico) from snowflake.anexo_iv_fechados f), '[]'::jsonb),
    'backlog', coalesce((select jsonb_agg(to_jsonb(b) order by b.dias_atraso desc) from snowflake.anexo_iv_backlog b), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.dados_snowflake(text) from public;
grant execute on function public.dados_snowflake(text) to anon, authenticated;

-- O hash do token é gravado fora do repositório:
--   insert into snowflake.meta values ('token_sha256', encode(extensions.digest('<token>', 'sha256'), 'hex'))
--   on conflict (chave) do update set valor = excluded.valor;
