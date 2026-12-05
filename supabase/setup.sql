begin;

create table if not exists public.stillpoint_profiles (
  user_id text primary key,
  age integer check (age between 0 and 130),
  gender text not null default '' check (char_length(gender) <= 100),
  ethnicity text not null default '' check (char_length(ethnicity) <= 200)
);

alter table public.stillpoint_profiles
  add column if not exists region text not null default '' check (region in ('', 'East', 'West', 'Other'));

alter table public.stillpoint_profiles
  add column if not exists name text not null default '' check (char_length(name) <= 100),
  add column if not exists date_of_birth date;

create table if not exists public.stillpoint_feelings (
  user_id text not null,
  day date not null,
  mood text not null check (mood in ('anxiety_moderate', 'depression_moderate', 'stress_moderate', 'okay')),
  primary key (user_id, day)
);

alter table public.stillpoint_profiles enable row level security;
alter table public.stillpoint_feelings enable row level security;
revoke all on public.stillpoint_profiles, public.stillpoint_feelings from public, anon, authenticated;
grant select, insert, update, delete on public.stillpoint_profiles, public.stillpoint_feelings to service_role;

commit;
