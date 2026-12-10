-- MRE 360 · Perfis de usuário com nível hierárquico (N1 a N6)
-- Rodar uma vez no Supabase: SQL Editor → New query → colar → Run.

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  nome       text,
  email      text,
  nivel      text not null default 'N1' check (nivel in ('N1', 'N2', 'N3', 'N4', 'N5', 'N6')),
  criado_em  timestamptz not null default now()
);

comment on table public.profiles is 'Perfil de cada usuário do MRE 360. nivel = alçada no fluxo de demandas (N1 a N6).';

-- Cria o perfil automaticamente quando um usuário é criado/convidado (nível padrão N1).
create or replace function public.criar_perfil_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nome, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

-- Perfis de usuários que já existiam antes desta migração.
insert into public.profiles (id, nome, email)
select id, split_part(email, '@', 1), email from auth.users
on conflict (id) do nothing;

-- Segurança (RLS)
alter table public.profiles enable row level security;

-- Qualquer usuário logado pode ver os perfis (necessário para atribuir demandas no Kanban).
drop policy if exists "perfis visiveis para logados" on public.profiles;
create policy "perfis visiveis para logados"
  on public.profiles for select
  to authenticated
  using (true);

-- Cada usuário só altera o próprio perfil, e só a coluna nome.
-- O nível é definido pelo administrador no painel do Supabase (Table Editor) ou via SQL.
drop policy if exists "usuario edita o proprio perfil" on public.profiles;
create policy "usuario edita o proprio perfil"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

revoke all on public.profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant update (nome) on public.profiles to authenticated;

-- Nível do usuário logado (uso futuro nas políticas do Kanban).
create or replace function public.nivel_atual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nivel from public.profiles where id = auth.uid();
$$;

grant execute on function public.nivel_atual() to authenticated;

-- Exemplo para promover alguém:
-- update public.profiles set nivel = 'N4' where email = 'pessoa@equatorialenergia.com.br';
