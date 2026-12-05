alter table public.stillpoint_profiles
  add column if not exists name text not null default '' check (char_length(name) <= 100),
  add column if not exists date_of_birth date;
