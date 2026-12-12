-- Initial business schema. Keep this file unchanged once applied.
create table public.prompts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.uid()
    references auth."user"(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  content text not null check (char_length(content) between 1 and 12000),
  created_at timestamptz not null default now()
);

create index prompts_user_created_idx on public.prompts(user_id, created_at desc);
alter table public.prompts enable row level security;

create policy prompts_select_own on public.prompts for select
  to authenticated using ((select auth.uid()) = user_id);

create policy prompts_insert_own on public.prompts for insert
  to authenticated with check ((select auth.uid()) = user_id);

create policy prompts_update_own on public.prompts for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy prompts_delete_own on public.prompts for delete
  to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.prompts to authenticated;
