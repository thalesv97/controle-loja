-- Bazar Maria: cole tudo no SQL Editor do Supabase e clique em Run.
-- Pode ser executado mais de uma vez sem perder dados.

create table if not exists public.membros (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.vendas (
  id uuid primary key,
  data date not null,
  itens jsonb not null check (jsonb_typeof(itens) = 'array'),
  total integer not null check (total > 0),            -- em centavos
  forma text not null check (forma in ('pix', 'dinheiro', 'cartao', 'depois')),
  cliente text,
  vencimento date,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  excluido_em timestamptz,
  check (forma <> 'depois' or cliente is not null)
);

create table if not exists public.despesas (
  id uuid primary key,
  data date not null,
  descricao text not null,
  categoria text not null default 'Outros',
  total integer not null check (total > 0),
  forma text check (forma in ('pix', 'dinheiro', 'cartao')),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  excluido_em timestamptz
);

create table if not exists public.recebimentos (
  id uuid primary key,
  data date not null,
  cliente text not null,
  total integer not null check (total > 0),
  forma text check (forma in ('pix', 'dinheiro', 'cartao')),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  excluido_em timestamptz
);

create index if not exists vendas_data on public.vendas (data);
create index if not exists despesas_data on public.despesas (data);
create index if not exists recebimentos_data on public.recebimentos (data);

-- Só quem está na lista de membros acessa. Criar uma conta não basta.
create or replace function public.eh_membro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros where user_id = (select auth.uid()));
$$;
revoke all on function public.eh_membro() from public, anon;
grant execute on function public.eh_membro() to authenticated;

alter table public.membros enable row level security;
revoke all on public.membros from anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['vendas', 'despesas', 'recebimentos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    -- Sem permissão de apagar: o histórico fica preservado.
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('drop policy if exists ler on public.%I', t);
    execute format('drop policy if exists criar on public.%I', t);
    execute format('drop policy if exists alterar on public.%I', t);
    execute format('create policy ler on public.%I for select to authenticated using ((select public.eh_membro()))', t);
    execute format('create policy criar on public.%I for insert to authenticated with check ((select public.eh_membro()))', t);
    execute format('create policy alterar on public.%I for update to authenticated using ((select public.eh_membro())) with check ((select public.eh_membro()))', t);
  end loop;
end $$;
