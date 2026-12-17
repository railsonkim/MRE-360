-- MRE 360 · Anexos do escalonamento de demandas
-- Bucket PRIVADO no Supabase Storage + tabela que registra cada anexo.
-- Acesso só para usuários logados (role authenticated). Arquivos são lidos por link assinado (5 min).
-- Limites: 10 MB por arquivo; PDF, imagens, planilhas, Word, texto e e-mail (.eml/.msg).

-- 1) Bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'anexos-escalonamento',
  'anexos-escalonamento',
  false,
  10485760,
  array[
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp', 'image/heic',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'message/rfc822', 'application/vnd.ms-outlook'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) Políticas do Storage: logado lê e envia; ninguém altera ou apaga pelo app (histórico é imutável).
drop policy if exists "anexos escalonamento: logado le" on storage.objects;
create policy "anexos escalonamento: logado le"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'anexos-escalonamento');

drop policy if exists "anexos escalonamento: logado envia" on storage.objects;
create policy "anexos escalonamento: logado envia"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'anexos-escalonamento' and owner_id = (select auth.uid())::text);

-- O app remove o arquivo se o registro falhar no meio do envio: só o próprio autor pode apagar o que enviou.
drop policy if exists "anexos escalonamento: autor apaga" on storage.objects;
create policy "anexos escalonamento: autor apaga"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'anexos-escalonamento' and owner_id = (select auth.uid())::text);

-- 3) Registro dos anexos (para consulta e auditoria, independente do navegador)
create table if not exists public.escalonamento_anexos (
  id             uuid primary key,
  protocolo      text not null,
  nivel_destino  text not null check (nivel_destino in ('N1', 'N2', 'N3', 'N4', 'N5', 'N6')),
  nome           text not null,
  caminho        text not null unique,
  mime           text not null,
  tamanho        bigint not null check (tamanho > 0 and tamanho <= 10485760),
  enviado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em      timestamptz not null default now()
);

comment on table public.escalonamento_anexos is 'Arquivos anexados ao escalonar uma demanda (arquivo no bucket anexos-escalonamento).';

create index if not exists escalonamento_anexos_protocolo_idx on public.escalonamento_anexos (protocolo);
create index if not exists escalonamento_anexos_enviado_por_idx on public.escalonamento_anexos (enviado_por);

alter table public.escalonamento_anexos enable row level security;

drop policy if exists "anexos: logado le" on public.escalonamento_anexos;
create policy "anexos: logado le"
  on public.escalonamento_anexos for select
  to authenticated
  using (true);

drop policy if exists "anexos: logado registra o que enviou" on public.escalonamento_anexos;
create policy "anexos: logado registra o que enviou"
  on public.escalonamento_anexos for insert
  to authenticated
  with check (enviado_por = (select auth.uid()));
