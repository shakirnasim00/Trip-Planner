-- The trip's Spotify playlist, shown under the budget
alter table public.trips add column if not exists playlist_url text
  check (playlist_url is null or playlist_url ~ '^https://open\.spotify\.com/playlist/[A-Za-z0-9]{10,40}$');
