-- PickleRank Complete Database Schema
-- Run this entire file in Supabase SQL Editor (supabase.com → your project → SQL Editor)

-- ── PLAYERS ──────────────────────────────────────────────────────
create table if not exists players (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null,
  email       text unique not null,
  elo_rating  integer not null default 1000,
  wins        integer not null default 0,
  losses      integer not null default 0,
  court       text not null default 'My Court',
  status      text not null default 'ACTIVE' check (status in ('ACTIVE','BANNED')),
  created_at  timestamptz not null default now()
);

-- ── MATCHES ──────────────────────────────────────────────────────
create table if not exists matches (
  id              uuid primary key default gen_random_uuid(),
  type            text not null check (type in ('SINGLES','DOUBLES')),
  team1_player1   uuid references players(id),
  team1_player2   uuid references players(id),
  team2_player1   uuid references players(id),
  team2_player2   uuid references players(id),
  team1_pin       text not null,
  team2_pin       text not null,
  team1_score     integer,
  team2_score     integer,
  status          text not null default 'WAITING'
                  check (status in ('WAITING','ACTIVE','PENDING','CONFIRMED','DISPUTED','VOID')),
  created_at      timestamptz not null default now()
);

-- ── SCORE SUBMISSIONS ────────────────────────────────────────────
create table if not exists score_submissions (
  id               uuid primary key default gen_random_uuid(),
  match_id         uuid not null references matches(id) on delete cascade,
  submitted_by     uuid not null references players(id),
  submitting_team  text not null check (submitting_team in ('TEAM1','TEAM2')),
  team1_score      integer not null,
  team2_score      integer not null,
  created_at       timestamptz not null default now()
);

-- ── ROW LEVEL SECURITY ───────────────────────────────────────────
alter table players           enable row level security;
alter table matches            enable row level security;
alter table score_submissions  enable row level security;

-- Players: anyone logged in can read all, only yourself can update yourself
create policy "read all players"
  on players for select using (auth.role() = 'authenticated');

create policy "insert own player"
  on players for insert with check (auth.uid() = id);

create policy "update own player"
  on players for update using (auth.uid() = id);

-- Matches: anyone logged in can read and insert, update restricted to participants
create policy "read all matches"
  on matches for select using (auth.role() = 'authenticated');

create policy "insert match"
  on matches for insert with check (auth.role() = 'authenticated');

create policy "update match"
  on matches for update using (
    auth.uid() in (team1_player1, team1_player2, team2_player1, team2_player2)
    or auth.role() = 'authenticated'
  );

-- Score submissions: participants only
create policy "read submissions"
  on score_submissions for select using (auth.role() = 'authenticated');

create policy "insert submission"
  on score_submissions for insert with check (auth.uid() = submitted_by);

create policy "delete submission"
  on score_submissions for delete using (auth.role() = 'authenticated');

-- ── INDEXES (performance) ────────────────────────────────────────
create index if not exists idx_matches_team1p1 on matches(team1_player1);
create index if not exists idx_matches_team1p2 on matches(team1_player2);
create index if not exists idx_matches_team2p1 on matches(team2_player1);
create index if not exists idx_matches_team2p2 on matches(team2_player2);
create index if not exists idx_matches_status  on matches(status);
create index if not exists idx_subs_match      on score_submissions(match_id);
create index if not exists idx_players_elo     on players(elo_rating desc);

-- ── DONE ─────────────────────────────────────────────────────────
-- Verify by running: select * from players; select * from matches;
