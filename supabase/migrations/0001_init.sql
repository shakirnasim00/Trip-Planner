-- Trip Planner: initial schema.
-- Paste into the Supabase SQL Editor and run once (or use `supabase db push`).
--
-- Model: anyone who's a member of a trip can read and edit everything on it. The creator is its
-- owner: only the owner can delete the trip or remove other people. People join by accepting an
-- invite: an email invite (for one address) or a share link (anyone signed in who has the link).

-- ---------------------------------------------------------------------------------------------
-- Profiles: one per signed-in user, filled from their Google account or sign-up form
-- ---------------------------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  email        text,
  display_name text,
  avatar_url   text,
  created_at   timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- Trips and who's on them
-- ---------------------------------------------------------------------------------------------
create table public.trips (
  id          uuid primary key default gen_random_uuid(),
  created_by  uuid not null default auth.uid() references auth.users on delete cascade,
  destination text not null check (length(destination) between 1 and 60),
  -- Custom title; null shows "Trip to {destination}"
  name        text check (length(name) <= 60),
  -- Map place picked from the suggestions (name, label, region, country, countryCode, lat, lon, bounds, type, osmId)
  place       jsonb,
  start_date  date,
  end_date    date,
  party       text not null check (party in ('solo', 'duo', 'group')),
  -- Path in the trip-photos storage bucket, e.g. "{trip id}/cover.jpg"
  photo_path  text,
  budget      numeric(12, 2) check (budget >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check ((start_date is null) = (end_date is null)),
  check (end_date >= start_date)
);

create table public.trip_members (
  trip_id   uuid not null references public.trips on delete cascade,
  user_id   uuid not null references auth.users on delete cascade,
  role      text not null default 'editor' check (role in ('owner', 'editor')),
  joined_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index on public.trip_members (user_id);

-- Security definer so policies can ask "is this user on the trip?" without recursing into
-- trip_members' own policies
create function public.is_trip_member(t uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_members where trip_id = t and user_id = auth.uid());
$$;

create function public.is_trip_owner(t uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_members where trip_id = t and user_id = auth.uid() and role = 'owner');
$$;

-- Whoever creates a trip becomes its owner
create function public.add_trip_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.trip_members (trip_id, user_id, role) values (new.id, new.created_by, 'owner');
  return new;
end $$;

create trigger on_trip_created
  after insert on public.trips
  for each row execute function public.add_trip_owner();

-- ---------------------------------------------------------------------------------------------
-- What's on a trip
-- ---------------------------------------------------------------------------------------------
-- Flights, stays, activities and road trips. day = null means it isn't scheduled yet
-- (Play it by Ear on the itinerary, Wishlist on the trip page).
create table public.trip_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips on delete cascade,
  kind       text not null check (kind in ('flight', 'stay', 'activity', 'road')),
  title      text not null check (length(title) between 1 and 80),
  day        date,
  start_time time,
  end_time   time,
  cost       numeric(12, 2) check (cost >= 0),
  booked     boolean not null default false,
  link       text,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (day is not null or (start_time is null and end_time is null)),
  check (start_time is not null or end_time is null)
);
create index on public.trip_items (trip_id);

-- Before You Go
create table public.checklist_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips on delete cascade,
  text       text not null check (length(text) between 1 and 120),
  done       boolean not null default false,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.checklist_items (trip_id);

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger touch before update on public.trips for each row execute function public.touch_updated_at();
create trigger touch before update on public.trip_items for each row execute function public.touch_updated_at();
create trigger touch before update on public.checklist_items for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------------
-- Invites. email set = an invite for that address; email null = a share link anyone can use.
-- ---------------------------------------------------------------------------------------------
create table public.trip_invites (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips on delete cascade,
  email       text check (email = lower(email)),
  -- The secret part of the link: /invite/{token}
  token       uuid not null unique default gen_random_uuid(),
  invited_by  uuid default auth.uid() references auth.users on delete set null,
  created_at  timestamptz not null default now(),
  accepted_by uuid references auth.users on delete set null,
  accepted_at timestamptz,
  revoked_at  timestamptz
);
create index on public.trip_invites (trip_id);
create index on public.trip_invites (email) where accepted_at is null and revoked_at is null;
-- One open invite per address per trip
create unique index on public.trip_invites (trip_id, email) where email is not null and accepted_at is null and revoked_at is null;

-- Join a trip from an invite link. Returns the trip id to open.
create function public.accept_invite(invite_token uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.trip_invites;
  me  uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in to accept this invite' using errcode = '28000';
  end if;

  select * into inv from public.trip_invites where token = invite_token;
  if not found or inv.revoked_at is not null then
    raise exception 'This invite link is no longer valid' using errcode = 'P0002';
  end if;

  if inv.email is not null then
    if inv.email <> lower(coalesce(auth.jwt() ->> 'email', '')) then
      raise exception 'This invite was sent to a different email address' using errcode = '42501';
    end if;
    if inv.accepted_at is not null and inv.accepted_by <> me then
      raise exception 'This invite has already been used' using errcode = 'P0002';
    end if;
    update public.trip_invites set accepted_by = me, accepted_at = coalesce(accepted_at, now()) where id = inv.id;
  end if;

  insert into public.trip_members (trip_id, user_id, role)
  values (inv.trip_id, me, 'editor')
  on conflict do nothing;

  return inv.trip_id;
end $$;

-- What an invite link shows before you accept: just enough to say "Join Trip to Kyoto"
create function public.invite_preview(invite_token uuid)
returns table (trip_id uuid, title text, destination text, start_date date, end_date date, invited_by_name text)
language sql stable security definer set search_path = '' as $$
  select t.id, coalesce(t.name, 'Trip to ' || t.destination), t.destination, t.start_date, t.end_date, p.display_name
  from public.trip_invites i
  join public.trips t on t.id = i.trip_id
  left join public.profiles p on p.id = i.invited_by
  where i.token = invite_token and i.revoked_at is null;
$$;

-- ---------------------------------------------------------------------------------------------
-- Row level security: nobody sees or changes a trip they aren't on
-- ---------------------------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.trips           enable row level security;
alter table public.trip_members    enable row level security;
alter table public.trip_items      enable row level security;
alter table public.checklist_items enable row level security;
alter table public.trip_invites    enable row level security;

-- Profiles: yourself, and anyone you share a trip with (for Who's going)
create policy "Read own and co-travellers' profiles" on public.profiles for select to authenticated using (
  id = auth.uid()
  or exists (
    select 1 from public.trip_members mine
    join public.trip_members theirs on theirs.trip_id = mine.trip_id
    where mine.user_id = auth.uid() and theirs.user_id = profiles.id
  )
);
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Trips
create policy "Members read trips" on public.trips for select to authenticated
  using (public.is_trip_member(id) or created_by = auth.uid());
create policy "Create own trips" on public.trips for insert to authenticated
  with check (created_by = auth.uid());
create policy "Members edit trips" on public.trips for update to authenticated
  using (public.is_trip_member(id)) with check (public.is_trip_member(id));
create policy "Owners delete trips" on public.trips for delete to authenticated
  using (public.is_trip_owner(id));

-- Members: see who's on your trips; leave a trip yourself; owners can remove others.
-- Joining only happens through accept_invite() (and the owner row through the trip trigger).
create policy "Members see members" on public.trip_members for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "Leave or remove" on public.trip_members for delete to authenticated
  using ((user_id = auth.uid() and role <> 'owner') or (public.is_trip_owner(trip_id) and role <> 'owner'));

-- Items and checklist: full access for members
create policy "Members manage items" on public.trip_items for all to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy "Members manage checklist" on public.checklist_items for all to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));

-- Invites: members can see, create and revoke them; invitees see invites sent to their email
create policy "Members and invitees read invites" on public.trip_invites for select to authenticated using (
  public.is_trip_member(trip_id)
  or (email is not null and email = lower(auth.jwt() ->> 'email') and accepted_at is null and revoked_at is null)
);
create policy "Members create invites" on public.trip_invites for insert to authenticated
  with check (public.is_trip_member(trip_id) and invited_by = auth.uid() and accepted_at is null and revoked_at is null);
create policy "Members revoke invites" on public.trip_invites for update to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));

-- Only signed-in users touch any of this; the public (anon) role gets nothing
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_trip_member(uuid), public.is_trip_owner(uuid),
  public.accept_invite(uuid), public.invite_preview(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Trip photos: private bucket, files stored under "{trip id}/…", readable and writable by members
-- ---------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-photos', 'trip-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Members read trip photos" on storage.objects for select to authenticated
  using (bucket_id = 'trip-photos' and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy "Members upload trip photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'trip-photos' and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy "Members replace trip photos" on storage.objects for update to authenticated
  using (bucket_id = 'trip-photos' and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy "Members delete trip photos" on storage.objects for delete to authenticated
  using (bucket_id = 'trip-photos' and public.is_trip_member(((storage.foldername(name))[1])::uuid));

-- ---------------------------------------------------------------------------------------------
-- Live updates: changes from other people on the trip show up without refreshing
-- ---------------------------------------------------------------------------------------------
alter publication supabase_realtime add table public.trips, public.trip_members, public.trip_items, public.checklist_items;
