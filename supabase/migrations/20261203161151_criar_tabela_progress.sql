-- Progresso de cada usuário (o estado inteiro do app, em JSON).
-- Cada pessoa só pode ler e escrever a própria linha (RLS).
create table public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint progress_data_size check (pg_column_size(data) < 3000000)
);

alter table public.progress enable row level security;

create policy "Usuário lê o próprio progresso" on public.progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Usuário cria o próprio progresso" on public.progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Usuário atualiza o próprio progresso" on public.progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Usuário apaga o próprio progresso" on public.progress
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.progress from anon;
grant select, insert, update, delete on public.progress to authenticated;
