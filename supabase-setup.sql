-- Run this once inside Supabase: Dashboard → SQL Editor → New query → Run

create table if not exists app_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into app_state (id, data)
values ('main', '{}'::jsonb)
on conflict (id) do nothing;

alter table app_state enable row level security;

create policy "allow anon read/write on app_state"
on app_state
for all
using (true)
with check (true);
