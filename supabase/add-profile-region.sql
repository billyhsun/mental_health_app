alter table public.stillpoint_profiles
  add column if not exists region text not null default '' check (region in ('', 'East', 'West', 'Other'));
