-- Apply before publishing the favorites UI. Existing rows retain their content.
alter table public.prompts
  add column is_favorite boolean not null default false;
