-- MRE 360 · Carga da base real do Snowflake (Regional Sul) no banco.
-- Recebe as linhas exportadas do Snowflake (OBJECT_CONSTRUCT, chaves em maiúsculas) e reconstrói as tabelas
-- do schema snowflake com a mesma lógica de scripts/exportar_snowflake.py.
-- Protegida por um token de carga próprio (hash em snowflake.meta, chave 'carga_sha256'), gravado fora do repositório.

create or replace function snowflake.chave(nome text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when coalesce(trim(nome), '') = '' then 'NAO IDENTIFICADO' else
    trim(regexp_replace(
      replace(replace(translate(upper(nome), 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'AAAAAEEEEIIIIOOOOOUUUUCN'), '-', ' '), '''', ''),
      '\s+', ' ', 'g'))
  end
$$;

create or replace function snowflake.capitalizar(s text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when coalesce(trim(s), '') = '' then null else upper(left(trim(s), 1)) || lower(substr(trim(s), 2)) end
$$;

create or replace function snowflake.data(v text)
returns date
language plpgsql
immutable
set search_path = ''
as $$
begin
  return left(v, 10)::date;
exception when others then
  return null;
end;
$$;

-- Municípios da Regional Sul (lista do Radar, src/data/municipios-pa.json).
create table if not exists snowflake.municipios_sul (chave text primary key);
alter table snowflake.municipios_sul enable row level security;
revoke all on snowflake.municipios_sul from public, anon, authenticated;
insert into snowflake.municipios_sul values
  ('ABEL FIGUEIREDO'), ('BANNACH'), ('BOM JESUS DO TOCANTINS'), ('BREJO GRANDE DO ARAGUAIA'), ('BREU BRANCO'),
  ('CANAA DOS CARAJAS'), ('CONCEICAO DO ARAGUAIA'), ('CUMARU DO NORTE'), ('CURIONOPOLIS'), ('DOM ELISEU'),
  ('ELDORADO DO CARAJAS'), ('FLORESTA DO ARAGUAIA'), ('GOIANESIA DO PARA'), ('ITUPIRANGA'), ('JACUNDA'), ('MARABA'),
  ('NOVA IPIXUNA'), ('NOVO REPARTIMENTO'), ('OURILANDIA DO NORTE'), ('PALESTINA DO PARA'), ('PARAUAPEBAS'),
  ('PAU DARCO'), ('PICARRA'), ('REDENCAO'), ('RIO MARIA'), ('RONDON DO PARA'), ('SANTA MARIA DAS BARREIRAS'),
  ('SANTANA DO ARAGUAIA'), ('SAPUCAIA'), ('SAO DOMINGOS DO ARAGUAIA'), ('SAO FELIX DO XINGU'),
  ('SAO GERALDO DO ARAGUAIA'), ('SAO JOAO DO ARAGUAIA'), ('TUCUMA'), ('TUCURUI'), ('XINGUARA'), ('AGUA AZUL DO NORTE')
on conflict do nothing;

-- backlog: linhas de ANEXOIV_PENDENTES_BASE (Regional Sul)
-- fechados: MES, MUNICIPIO, SERVICO, TOTAL, FP (ANEXOIV_FECHADAS_BASE, Sul, 180 dias)
-- reclamacoes: MUNICIPIO, TIPO (REC|GC), N (RECLAMACAO_FECHADA, 180 dias)
create or replace function public.carregar_snowflake(token text, backlog jsonb, fechados jsonb, reclamacoes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  esperado text;
  n_backlog int;
  n_fechados int;
  n_sinais int;
begin
  select valor into esperado from snowflake.meta where chave = 'carga_sha256';
  if esperado is null or token is null
     or encode(extensions.digest(token, 'sha256'), 'hex') <> esperado then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  delete from snowflake.anexo_iv_backlog where true;
  insert into snowflake.anexo_iv_backlog
  select distinct on (nota) * from (
    select
      trim(b->>'NOTA') as nota,
      snowflake.chave(b->>'MUNICIPIO') as municipio,
      coalesce(snowflake.capitalizar(b->>'DESCRICAO'), 'Não informado') as servico,
      coalesce(snowflake.capitalizar(b->>'DESCRICAO_2'), 'Não informado') as grupo,
      coalesce(nullif(upper(trim(b->>'STATUS_CCS')), ''), '—') as status_ccs,
      snowflake.chave(b->>'DESCRICAO_2') = 'CONEXAO COM OBRAS' as obra,
      coalesce(snowflake.capitalizar(b->>'GERENCIA'), 'Não informada') as gerencia,
      snowflake.chave(b->>'GERENCIA') = 'MANUTENCAO' as manutencao,
      nullif(trim(b->>'TXT_MEDIDA_PENDENTE'), '') as medida,
      nullif(trim(b->>'CARTEIRA'), '') as carteira,
      nullif(trim(b->>'AGE'), '') as giro,
      snowflake.data(b->>'INICIO_DESEJADO') as abertura,
      snowflake.data(b->>'CONCLUSAO_DESEJADA') as prazo,
      coalesce(current_date - snowflake.data(b->>'CONCLUSAO_DESEJADA'), 0) as dias_atraso,
      upper(trim(coalesce(b->>'STATUS_PRAZO', ''))) = 'FP' as fora_prazo,
      round(case when upper(trim(coalesce(b->>'STATUS_PRAZO', ''))) = 'FP'
        then coalesce(nullif((b->>'VALOR_MULTA')::numeric, 0), (b->>'VALOR_MULTA_MAIS_UM_DIA')::numeric, 0)
        else coalesce((b->>'VALOR_MULTA_A_VENCER')::numeric, 0) end, 2) as valor_multa
    from jsonb_array_elements(backlog) b
    where coalesce(trim(b->>'NOTA'), '') <> ''
  ) x
  order by nota;
  get diagnostics n_backlog = row_count;

  delete from snowflake.anexo_iv_fechados where true;
  insert into snowflake.anexo_iv_fechados
  select f->>'MES', snowflake.chave(f->>'MUNICIPIO'), coalesce(snowflake.capitalizar(f->>'SERVICO'), 'Não informado'),
         sum((f->>'TOTAL')::int), sum(coalesce((f->>'FP')::int, 0))
  from jsonb_array_elements(fechados) f
  where coalesce(f->>'MES', '') <> ''
  group by 1, 2, 3;
  get diagnostics n_fechados = row_count;

  delete from snowflake.sinais where true;
  insert into snowflake.sinais
  select m.chave,
    coalesce((select sum((r->>'N')::int) from jsonb_array_elements(reclamacoes) r
              where snowflake.chave(r->>'MUNICIPIO') = m.chave and r->>'TIPO' = 'REC'), 0),
    coalesce((select sum((r->>'N')::int) from jsonb_array_elements(reclamacoes) r
              where snowflake.chave(r->>'MUNICIPIO') = m.chave and r->>'TIPO' = 'GC'), 0),
    coalesce((select sum(total) from snowflake.anexo_iv_fechados f where f.municipio = m.chave), 0),
    coalesce((select sum(fora_prazo) from snowflake.anexo_iv_fechados f where f.municipio = m.chave), 0)
  from snowflake.municipios_sul m;
  get diagnostics n_sinais = row_count;

  insert into snowflake.meta (chave, valor) values
    ('geradoEm', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"+00:00"')),
    ('dataBase', current_date::text),
    ('dias', '180'),
    ('regional', 'SUL')
  on conflict (chave) do update set valor = excluded.valor;

  return jsonb_build_object('backlog', n_backlog, 'fechados', n_fechados, 'sinais', n_sinais);
end;
$$;

revoke execute on function public.carregar_snowflake(text, jsonb, jsonb, jsonb) from public;
grant execute on function public.carregar_snowflake(text, jsonb, jsonb, jsonb) to anon, authenticated;
revoke execute on function snowflake.chave(text), snowflake.capitalizar(text), snowflake.data(text) from public;
