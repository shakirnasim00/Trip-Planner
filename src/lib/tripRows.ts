/**
 * Converting between the app's Trip shape and the database tables (see supabase/migrations).
 * Pure functions, no Supabase calls, so they're easy to test.
 */
import type { ChecklistItem, Invite, Member, Party, Plan, PlanKind, Todo, Trip, TripPlace } from "./types";

export interface TripRow {
  id: string;
  destination: string;
  name: string | null;
  place: TripPlace | null;
  start_date: string | null;
  end_date: string | null;
  party: Party;
  photo_path: string | null;
  budget: number | null;
  playlist_url: string | null;
  created_at: string;
}

export interface ItemRow {
  id: string;
  trip_id: string;
  kind: PlanKind;
  title: string;
  day: string | null;
  end_day: string | null;
  start_time: string | null;
  end_time: string | null;
  cost: number | null;
  booked: boolean;
  link: string | null;
}

export interface ChecklistRow {
  id: string;
  trip_id: string;
  text: string;
  done: boolean;
}

export interface InviteRow {
  id: string;
  trip_id: string;
  /** null for the share link */
  email: string | null;
  token: string;
}

export interface MemberRow {
  trip_id: string;
  user_id: string;
  role: "owner" | "editor";
}

export interface ProfileRow {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);
const num = (n: number | string | null) => (n == null ? null : Number(n));

/** Database rows → the Trip the pages work with */
export function rowsToTrip(
  row: TripRow,
  items: ItemRow[],
  checklist: ChecklistRow[],
  invites: InviteRow[],
  photoUrl: string | null,
  members: MemberRow[] = [],
  profiles: Map<string, ProfileRow> = new Map(),
  myId: string | null = null,
): Trip {
  const link = invites.filter((i) => i.email == null).at(-1);
  const plans: Plan[] = [];
  const todos: Todo[] = [];
  for (const i of items) {
    const common = { id: i.id, kind: i.kind, cost: num(i.cost), booked: i.booked, link: i.link };
    if (i.day) plans.push({ ...common, title: i.title, day: i.day, endDay: i.end_day ?? null, start: hhmm(i.start_time), end: hhmm(i.end_time) });
    else todos.push({ ...common, text: i.title, done: false });
  }
  return {
    id: row.id,
    destination: row.destination,
    place: row.place,
    name: row.name,
    start: row.start_date,
    end: row.end_date,
    party: row.party,
    photo: photoUrl,
    budget: num(row.budget),
    playlist: row.playlist_url ?? null,
    todos,
    plans,
    checklist: checklist.map((c): ChecklistItem => ({ id: c.id, text: c.text, done: c.done })),
    invites: invites.filter((i) => i.email != null).map((i): Invite => ({ id: i.id, email: i.email!, token: i.token })),
    shareLink: link ? { id: link.id, token: link.token } : null,
    role: members.find((m) => m.user_id === myId)?.role ?? "editor",
    members: members.map((m): Member => {
      const p = profiles.get(m.user_id);
      return {
        userId: m.user_id,
        name: p?.display_name || p?.email?.split("@")[0] || "",
        avatar: p?.avatar_url ?? null,
        role: m.role,
      };
    }),
    createdAt: row.created_at,
  };
}

/** The trips-table columns a Trip sets (photo_path is handled separately, with the upload) */
export function tripColumns(t: Trip) {
  return {
    destination: t.destination.slice(0, 60),
    name: t.name ? t.name.slice(0, 60) : null,
    place: t.place,
    start_date: t.start,
    end_date: t.end,
    party: t.party,
    budget: t.budget,
    playlist_url: t.playlist,
  };
}

/** Calendar items and Wishlist ideas share one table: an item with no day is unscheduled */
export function itemRows(t: Trip): ItemRow[] {
  return [
    ...t.plans.map((p) => ({
      id: p.id,
      trip_id: t.id,
      kind: p.kind,
      title: p.title.slice(0, 80),
      day: p.day,
      end_day: p.start ? null : (p.endDay ?? null),
      start_time: p.start,
      end_time: p.start ? p.end : null,
      cost: p.cost,
      booked: p.booked,
      link: p.link,
    })),
    ...t.todos.map((x) => ({
      id: x.id,
      trip_id: t.id,
      kind: x.kind,
      title: x.text.slice(0, 80),
      day: null,
      end_day: null,
      start_time: null,
      end_time: null,
      cost: x.cost,
      booked: x.booked,
      link: x.link,
    })),
  ];
}

export function checklistRows(t: Trip): ChecklistRow[] {
  return t.checklist.map((c) => ({ id: c.id, trip_id: t.id, text: c.text.slice(0, 120), done: c.done }));
}

/** What changed between two lists of rows (matched by id): rows to upsert, ids to delete */
export function diffRows<R extends { id: string }>(before: R[], after: R[]): { upsert: R[]; remove: string[] } {
  const old = new Map(before.map((r) => [r.id, JSON.stringify(r)]));
  const keep = new Set(after.map((r) => r.id));
  return {
    upsert: after.filter((r) => old.get(r.id) !== JSON.stringify(r)),
    remove: before.filter((r) => !keep.has(r.id)).map((r) => r.id),
  };
}

/** Which trips-table columns differ, or null when none do */
export function changedTripColumns(before: Trip, after: Trip): Partial<ReturnType<typeof tripColumns>> | null {
  const a = tripColumns(before);
  const b = tripColumns(after);
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(b) as (keyof typeof b)[]) {
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out[k] = b[k];
  }
  return Object.keys(out).length ? (out as Partial<typeof b>) : null;
}
