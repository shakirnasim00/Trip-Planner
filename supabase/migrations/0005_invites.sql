-- Invites, part 2: declining, a list of your pending invites, and live updates.

-- Declined email invites stay on record (so they drop out of Who's going) but can still be
-- accepted later from the same link.
alter table public.trip_invites add column if not exists declined_at timestamptz;

-- One open invite per address per trip; a declined one no longer counts as open
drop index if exists public.trip_invites_trip_id_email_idx;
create unique index trip_invites_trip_id_email_idx on public.trip_invites (trip_id, email)
  where email is not null and accepted_at is null and revoked_at is null and declined_at is null;

drop policy if exists "Members and invitees read invites" on public.trip_invites;
create policy "Members and invitees read invites" on public.trip_invites for select to authenticated using (
  public.is_trip_member(trip_id)
  or (email is not null and email = lower(auth.jwt() ->> 'email')
      and accepted_at is null and revoked_at is null and declined_at is null)
);

-- Join a trip from an invite (link or email). Returns the trip id to open.
create or replace function public.accept_invite(invite_token uuid) returns uuid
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
    update public.trip_invites
      set accepted_by = me, accepted_at = coalesce(accepted_at, now()), declined_at = null
      where id = inv.id;
  end if;

  insert into public.trip_members (trip_id, user_id, role)
  values (inv.trip_id, me, 'editor')
  on conflict do nothing;

  return inv.trip_id;
end $$;

-- Say no to an email invite. Share links have nothing to record, so declining one does nothing.
create or replace function public.decline_invite(invite_token uuid) returns void
language sql security definer set search_path = '' as $$
  update public.trip_invites
    set declined_at = now()
    where token = invite_token
      and email is not null
      and email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and accepted_at is null and revoked_at is null;
$$;

-- What an invite link shows before you join. No row means the link is no longer valid.
drop function if exists public.invite_preview(uuid);
create function public.invite_preview(invite_token uuid)
returns table (
  trip_id uuid, title text, destination text, start_date date, end_date date, party text,
  invited_by_name text, invited_by_avatar text, member_count int,
  is_member boolean, for_other_email boolean, already_used boolean
)
language sql stable security definer set search_path = '' as $$
  select
    t.id,
    coalesce(t.name, 'Trip to ' || t.destination),
    t.destination, t.start_date, t.end_date, t.party,
    p.display_name, p.avatar_url,
    (select count(*)::int from public.trip_members m where m.trip_id = t.id),
    exists (select 1 from public.trip_members m where m.trip_id = t.id and m.user_id = auth.uid()),
    i.email is not null and i.email <> lower(coalesce(auth.jwt() ->> 'email', '')),
    i.email is not null and i.accepted_at is not null and i.accepted_by is distinct from auth.uid()
  from public.trip_invites i
  join public.trips t on t.id = i.trip_id
  left join public.profiles p on p.id = i.invited_by
  where i.token = invite_token and i.revoked_at is null;
$$;

-- Email invites waiting for the signed-in person, for the cards on their home page
create or replace function public.my_invites()
returns table (
  token uuid, trip_id uuid, title text, destination text, start_date date, end_date date, party text,
  invited_by_name text, invited_by_avatar text, created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select i.token, t.id, coalesce(t.name, 'Trip to ' || t.destination), t.destination, t.start_date, t.end_date,
         t.party, p.display_name, p.avatar_url, i.created_at
  from public.trip_invites i
  join public.trips t on t.id = i.trip_id
  left join public.profiles p on p.id = i.invited_by
  where i.email is not null
    and i.email = lower(coalesce(auth.jwt() ->> 'email', ''))
    and i.accepted_at is null and i.revoked_at is null and i.declined_at is null
    and not exists (select 1 from public.trip_members m where m.trip_id = t.id and m.user_id = auth.uid())
  order by i.created_at desc;
$$;

revoke execute on function public.decline_invite(uuid), public.invite_preview(uuid), public.my_invites()
  from anon, public;
grant execute on function public.decline_invite(uuid), public.invite_preview(uuid), public.my_invites()
  to authenticated;

-- New invites and answers show up live, for the people on the trip and for the invitee
do $$ begin
  alter publication supabase_realtime add table public.trip_invites;
exception when duplicate_object then null;
end $$;
