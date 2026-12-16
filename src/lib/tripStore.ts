"use client";

/**
 * Trip storage, backed by Supabase. Every page reads and writes trips through this module.
 *
 * - Reads: all trips the signed-in person is a member of are loaded once into memory, then kept
 *   fresh with Supabase Realtime, so edits from other people on the trip show up without a refresh.
 * - Writes are optimistic: the change shows immediately and is saved in the background. Writes run
 *   one at a time, in order. If one fails, the trips are reloaded from the database and an error is
 *   shown (useStoreMessage).
 * - Trips saved in this browser by the old, local-only version are uploaded to the account once.
 */
import { useSyncExternalStore } from "react";
import { newId } from "./ids";
import { PROFILE_CHANGED } from "./profile";
import { createClient } from "./supabase/client";
import {
  changedTripColumns,
  checklistRows,
  diffRows,
  itemRows,
  rowsToTrip,
  tripColumns,
  type ChecklistRow,
  type InviteRow,
  type MemberRow,
  type ProfileRow,
  type ItemRow,
  type TripRow,
} from "./tripRows";
import type { IncomingInvite, Invite, Party, Trip } from "./types";

type Status = "idle" | "loading" | "ready";
export interface StoreMessage {
  kind: "error" | "info";
  text: string;
}

interface State {
  status: Status;
  trips: Trip[];
  /** Email invites waiting for the signed-in person */
  incoming: IncomingInvite[];
  message: StoreMessage | null;
}

const EMPTY: Trip[] = [];
const NO_INVITES: IncomingInvite[] = [];
const PHOTO_BUCKET = "trip-photos";
const PHOTO_URL_TTL = 60 * 60 * 24; // signed photo links last a day…
const PHOTO_URL_REFRESH = 1000 * 60 * 60 * 12; // …and are renewed after 12 hours
const LEGACY_KEY = "tripplanner.trips";
const LEGACY_BACKUP_KEY = "tripplanner.trips.imported";
const IMPORT_LOCK_KEY = "tripplanner.importing";

let state: State = { status: "idle", trips: EMPTY, incoming: NO_INVITES, message: null };
let userId: string | null = null;
let started = false;
let lastCreatedId: string | null = null;
const listeners = new Set<() => void>();

// Where each trip's photo lives in storage, and the signed links we've made for them
const photoPaths = new Map<string, string>();
const photoUrls = new Map<string, { url: string; at: number }>();

const supabase = () => createClient();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function setTrips(update: (trips: Trip[]) => Trip[]) {
  set({ trips: update(state.trips) });
}

function fail(text: string, error?: unknown) {
  if (error) console.error(text, error);
  set({ message: { kind: "error", text } });
}

// ------------------------------------------------------------------------------------------------
// Loading
// ------------------------------------------------------------------------------------------------

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  // A new name or picture shows in Who's going
  window.addEventListener(PROFILE_CHANGED, () => userId && scheduleRefresh());
  const auth = supabase().auth;
  auth.onAuthStateChange((event, session) => {
    const id = session?.user.id ?? null;
    if (id === userId && event !== "SIGNED_OUT") return;
    userId = id;
    photoPaths.clear();
    photoUrls.clear();
    set({ trips: EMPTY, incoming: NO_INVITES, status: id ? "loading" : "ready" });
    if (id) {
      // Supabase asks that no other Supabase calls run inside this callback
      setTimeout(() => {
        load().then(importLocalTrips);
        listen();
      }, 0);
    } else {
      unlisten();
    }
  });
}

let loading: Promise<void> | null = null;
let reloadAgain = false;

/** Fetch everything the signed-in person can see. Overlapping calls are merged. */
function load(): Promise<void> {
  if (loading) {
    reloadAgain = true;
    return loading;
  }
  loading = (async () => {
    do {
      reloadAgain = false;
      await fetchAll();
    } while (reloadAgain);
  })().finally(() => (loading = null));
  return loading;
}

async function fetchAll() {
  const sb = supabase();
  const forUser = userId;
  const [trips, items, checklist, invites, members, incoming] = await Promise.all([
    sb.from("trips").select("id, destination, name, place, start_date, end_date, party, photo_path, budget, playlist_url, created_at").order("created_at", { ascending: false }),
    sb.from("trip_items").select("id, trip_id, kind, title, day, end_day, start_time, end_time, cost, booked, link").order("created_at"),
    sb.from("checklist_items").select("id, trip_id, text, done").order("created_at"),
    sb.from("trip_invites").select("id, trip_id, email, token").is("accepted_at", null).is("revoked_at", null).is("declined_at", null).order("created_at"),
    sb.from("trip_members").select("trip_id, user_id, role").order("joined_at"),
    sb.rpc("my_invites"),
  ]);
  if (forUser !== userId) return; // signed out or switched account meanwhile
  const error = trips.error ?? items.error ?? checklist.error ?? invites.error ?? members.error;
  if (error) {
    set({ status: "ready" });
    return fail("Couldn't load your trips. Check your connection and refresh the page.", error);
  }

  const rows = trips.data as TripRow[];
  for (const r of rows) {
    if (r.photo_path) photoPaths.set(r.id, r.photo_path);
    else photoPaths.delete(r.id);
  }
  const urls = await signPhotoUrls(rows.map((r) => r.photo_path).filter((p): p is string => !!p));

  const byTrip = <T extends { trip_id: string }>(list: T[]) => {
    const m = new Map<string, T[]>();
    for (const x of list) m.set(x.trip_id, [...(m.get(x.trip_id) ?? []), x]);
    return m;
  };
  const itemsBy = byTrip(items.data as ItemRow[]);
  const checksBy = byTrip(checklist.data as ChecklistRow[]);
  const invitesBy = byTrip(invites.data as InviteRow[]);
  const membersBy = byTrip(members.data as MemberRow[]);

  // Names and pictures of everyone on these trips (co-travellers' profiles are readable)
  const ids = [...new Set((members.data as MemberRow[]).map((m) => m.user_id))];
  const { data: profileRows } = ids.length
    ? await sb.from("profiles").select("id, email, display_name, avatar_url").in("id", ids)
    : { data: [] };
  if (forUser !== userId) return;
  const profiles = new Map(((profileRows ?? []) as ProfileRow[]).map((p) => [p.id, p]));

  set({
    status: "ready",
    trips: rows.map((r) =>
      rowsToTrip(
        r,
        itemsBy.get(r.id) ?? [],
        checksBy.get(r.id) ?? [],
        invitesBy.get(r.id) ?? [],
        r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
        membersBy.get(r.id) ?? [],
        profiles,
        forUser,
      ),
    ),
    // Older databases without my_invites() just show no invite cards
    incoming: incoming.error ? NO_INVITES : (incoming.data as IncomingRow[]).map(toIncoming),
  });
}

/** Private bucket, so photos are shown through short-lived signed links. Reuses fresh ones. */
async function signPhotoUrls(paths: string[]): Promise<Map<string, string>> {
  const now = Date.now();
  const stale = paths.filter((p) => !photoUrls.has(p) || now - photoUrls.get(p)!.at > PHOTO_URL_REFRESH);
  if (stale.length) {
    const { data } = await supabase().storage.from(PHOTO_BUCKET).createSignedUrls(stale, PHOTO_URL_TTL);
    for (const d of data ?? []) if (d.signedUrl && d.path) photoUrls.set(d.path, { url: d.signedUrl, at: now });
  }
  return new Map(paths.filter((p) => photoUrls.has(p)).map((p) => [p, photoUrls.get(p)!.url]));
}

// ------------------------------------------------------------------------------------------------
// Live updates from other people on the trip
// ------------------------------------------------------------------------------------------------

let channel: ReturnType<ReturnType<typeof supabase>["channel"]> | null = null;
let refreshTimer: number | undefined;

function listen() {
  unlisten();
  const sb = supabase();
  channel = sb.channel(`trips-${userId}`);
  for (const table of ["trips", "trip_members", "trip_items", "checklist_items", "trip_invites"]) {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, scheduleRefresh);
  }
  channel.subscribe();
}

function unlisten() {
  if (channel) supabase().removeChannel(channel);
  channel = null;
}

/** Batch bursts of changes, and wait for our own saves to finish so they aren't undone on screen */
function scheduleRefresh() {
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => {
    if (pending > 0) return scheduleRefresh();
    load();
  }, 400);
}

// ------------------------------------------------------------------------------------------------
// Saving
// ------------------------------------------------------------------------------------------------

let queue: Promise<unknown> = Promise.resolve();
let pending = 0;

/** Run database writes one after another. On failure: show why, and reload the real data. */
function enqueue(label: string, write: () => Promise<void>): Promise<boolean> {
  pending++;
  const run = queue.then(write).then(
    () => true,
    (error) => {
      fail(
        error instanceof NoticeError
          ? error.message
          : `Couldn't save ${label}. Your last change was undone. Check your connection and try again.`,
        error,
      );
      load();
      return false;
    },
  );
  queue = run.finally(() => pending--);
  return run;
}

/** An error whose message is written for people, shown as is instead of the generic one */
class NoticeError extends Error {}

/** Throws when a Supabase call reports an error, so enqueue() can handle it */
function check<T extends { error: unknown }>(result: T): T {
  if (result.error) throw result.error;
  return result;
}

async function uploadPhoto(tripId: string, dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${tripId}/cover-${Date.now()}.jpg`;
  check(await supabase().storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: blob.type || "image/jpeg" }));
  return path;
}

async function insertTrip(trip: Trip) {
  const sb = supabase();
  check(await sb.from("trips").insert({ id: trip.id, ...tripColumns(trip) }));
  try {
    await insertTripContents(trip);
  } catch (error) {
    // Don't leave half a trip behind: trying again would create a second copy
    const { data: files } = await sb.storage.from(PHOTO_BUCKET).list(trip.id);
    if (files?.length) await sb.storage.from(PHOTO_BUCKET).remove(files.map((f) => `${trip.id}/${f.name}`));
    await sb.from("trips").delete().eq("id", trip.id);
    throw error;
  }
}

async function insertTripContents(trip: Trip) {
  const sb = supabase();
  const items = itemRows(trip);
  if (items.length) check(await sb.from("trip_items").insert(items));
  const checklist = checklistRows(trip);
  if (checklist.length) check(await sb.from("checklist_items").insert(checklist));
  const invites = trip.invites.map((i) => ({ id: i.id, trip_id: trip.id, email: i.email.toLowerCase(), token: i.token }));
  if (invites.length) check(await sb.from("trip_invites").insert(invites));
  if (trip.photo?.startsWith("data:")) {
    const path = await uploadPhoto(trip.id, trip.photo);
    check(await sb.from("trips").update({ photo_path: path }).eq("id", trip.id));
    photoPaths.set(trip.id, path);
  }
}

/** Creates a trip. Resolves false (and shows an error) if it couldn't be saved. */
export async function addTrip(trip: Trip): Promise<boolean> {
  setTrips((trips) => [trip, ...trips]);
  lastCreatedId = trip.id;
  const ok = await enqueue("your new trip", () => insertTrip(trip));
  if (!ok) setTrips((trips) => trips.filter((t) => t.id !== trip.id));
  return ok;
}

/** Changes a trip: the page updates now, and only what changed is written to the database. */
export function updateTrip(id: string, patch: Partial<Omit<Trip, "id">>): void {
  const before = state.trips.find((t) => t.id === id);
  if (!before) return;
  const after = { ...before, ...patch };
  setTrips((trips) => trips.map((t) => (t.id === id ? after : t)));

  enqueue("your change", async () => {
    const sb = supabase();

    const columns = changedTripColumns(before, after);
    if (columns) check(await sb.from("trips").update(columns).eq("id", id));

    if ("plans" in patch || "todos" in patch) {
      const { upsert, remove } = diffRows(itemRows(before), itemRows(after));
      if (remove.length) check(await sb.from("trip_items").delete().in("id", remove));
      if (upsert.length) check(await sb.from("trip_items").upsert(upsert));
    }

    if ("checklist" in patch) {
      const { upsert, remove } = diffRows(checklistRows(before), checklistRows(after));
      if (remove.length) check(await sb.from("checklist_items").delete().in("id", remove));
      if (upsert.length) check(await sb.from("checklist_items").upsert(upsert));
    }

    if ("invites" in patch) {
      const was = new Set(before.invites.map((i) => i.id));
      const now = new Set(after.invites.map((i) => i.id));
      const added = after.invites.filter((i) => !was.has(i.id));
      const revoked = before.invites.filter((i) => !now.has(i.id)).map((i) => i.id);
      if (added.length) {
        check(await sb.from("trip_invites").insert(added.map((i) => ({ id: i.id, trip_id: id, email: i.email.toLowerCase(), token: i.token }))));
      }
      if (revoked.length) {
        check(await sb.from("trip_invites").update({ revoked_at: new Date().toISOString() }).in("id", revoked));
      }
    }

    if ("photo" in patch && after.photo !== before.photo) {
      const old = photoPaths.get(id);
      const path = after.photo?.startsWith("data:") ? await uploadPhoto(id, after.photo) : null;
      check(await sb.from("trips").update({ photo_path: path }).eq("id", id));
      if (path) photoPaths.set(id, path);
      else photoPaths.delete(id);
      if (old) await sb.storage.from(PHOTO_BUCKET).remove([old]);
      if (path) load(); // swap the data: preview for a signed link
    }
  });
}

/** Deletes a trip and everything on it. Only the trip's owner can; others get an error. */
export function removeTrip(id: string): void {
  const before = state.trips;
  setTrips((trips) => trips.filter((t) => t.id !== id));
  enqueue("the deletion", async () => {
    const sb = supabase();
    // Ask first: editors may remove photos, so a refused delete must not get as far as the photos
    const { data: owner } = check(await sb.rpc("is_trip_owner", { t: id }));
    if (!owner) {
      set({ trips: before });
      throw new NoticeError("Only the person who created this trip can delete it.");
    }
    // Photos first: once the trip is gone, nobody is a member any more and the files can't be reached
    const { data: files } = await sb.storage.from(PHOTO_BUCKET).list(id);
    if (files?.length) await sb.storage.from(PHOTO_BUCKET).remove(files.map((f) => `${id}/${f.name}`));
    const { data } = check(await sb.from("trips").delete().eq("id", id).select("id"));
    if (!data?.length) {
      set({ trips: before });
      throw new NoticeError("Only the person who created this trip can delete it.");
    }
    photoPaths.delete(id);
  });
}

// ------------------------------------------------------------------------------------------------
// Invites and people
// ------------------------------------------------------------------------------------------------

interface IncomingRow {
  token: string;
  trip_id: string;
  title: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  party: Party;
  invited_by_name: string | null;
  invited_by_avatar: string | null;
}

function toIncoming(r: IncomingRow): IncomingInvite {
  return {
    token: r.token,
    tripId: r.trip_id,
    title: r.title,
    destination: r.destination,
    start: r.start_date,
    end: r.end_date,
    party: r.party,
    invitedByName: r.invited_by_name,
    invitedByAvatar: r.invited_by_avatar,
  };
}

/** Shows a short notice at the bottom of the page */
export function notify(text: string, kind: StoreMessage["kind"] = "info") {
  set({ message: { kind, text } });
}

/** The full invite link for a token */
export function inviteUrl(token: string): string {
  return `${window.location.origin}/invite/${token}`;
}

/** Turns on the trip's share link (anyone with it can join). Returns its token right away. */
export function turnOnShareLink(tripId: string): string | null {
  const trip = state.trips.find((t) => t.id === tripId);
  if (!trip) return null;
  if (trip.shareLink) return trip.shareLink.token;
  const link = { id: newId(), token: newId() };
  setTrips((trips) => trips.map((t) => (t.id === tripId ? { ...t, shareLink: link } : t)));
  enqueue("the invite link", async () => {
    check(await supabase().from("trip_invites").insert({ id: link.id, trip_id: tripId, email: null, token: link.token }));
  });
  return link.token;
}

/** Turns the share link off: the old link stops working. A new one can be made later. */
export function turnOffShareLink(tripId: string): void {
  const link = state.trips.find((t) => t.id === tripId)?.shareLink;
  if (!link) return;
  setTrips((trips) => trips.map((t) => (t.id === tripId ? { ...t, shareLink: null } : t)));
  enqueue("the invite link", async () => {
    check(await supabase().from("trip_invites").update({ revoked_at: new Date().toISOString() }).eq("id", link.id));
  });
}

/** The trip's owner takes someone off the trip */
export function removeMember(tripId: string, memberId: string): void {
  setTrips((trips) =>
    trips.map((t) => (t.id === tripId ? { ...t, members: t.members.filter((m) => m.userId !== memberId) } : t)),
  );
  enqueue("that change", async () => {
    const { data } = check(
      await supabase().from("trip_members").delete().eq("trip_id", tripId).eq("user_id", memberId).select("user_id"),
    );
    if (!data?.length) throw new NoticeError("Only the person who created this trip can remove people.");
  });
}

/** Leave a trip someone else created. Resolves false if it didn't work. */
export async function leaveTrip(tripId: string): Promise<boolean> {
  const before = state.trips;
  setTrips((trips) => trips.filter((t) => t.id !== tripId));
  const ok = await enqueue("that change", async () => {
    const { data } = check(
      await supabase().from("trip_members").delete().eq("trip_id", tripId).eq("user_id", userId!).select("user_id"),
    );
    if (!data?.length) throw new NoticeError("You can't leave a trip you created. You can delete it instead.");
  });
  if (!ok) set({ trips: before });
  return ok;
}

/** Join a trip from an invite. Resolves to the trip's id, or an error message to show. */
export async function acceptInvite(token: string): Promise<{ tripId: string } | { error: string }> {
  const { data, error } = await supabase().rpc("accept_invite", { invite_token: token });
  if (error || !data) {
    const known = ["no longer valid", "different email", "already been used", "Sign in"];
    const message = error?.message ?? "";
    return {
      error: known.some((k) => message.includes(k))
        ? message + "."
        : "Couldn't join the trip. Check your connection and try again.",
    };
  }
  set({ incoming: state.incoming.filter((i) => i.token !== token) });
  await load();
  return { tripId: data as string };
}

/** Say no to an invite. Email invites are marked declined; a share link just isn't used. */
export async function declineInvite(token: string): Promise<boolean> {
  const before = state.incoming;
  set({ incoming: before.filter((i) => i.token !== token) });
  const { error } = await supabase().rpc("decline_invite", { invite_token: token });
  if (error) {
    set({ incoming: before });
    fail("Couldn't decline the invite. Check your connection and try again.", error);
    return false;
  }
  return true;
}

// ------------------------------------------------------------------------------------------------
// One-time move of trips saved in this browser (before accounts existed) into the account
// ------------------------------------------------------------------------------------------------

async function importLocalTrips() {
  let raw: string | null;
  try {
    raw = localStorage.getItem(LEGACY_KEY);
  } catch {
    return;
  }
  if (!raw) return;

  // Another tab may be doing this right now
  try {
    const lock = Number(localStorage.getItem(IMPORT_LOCK_KEY) ?? 0);
    if (Date.now() - lock < 60_000) return;
    localStorage.setItem(IMPORT_LOCK_KEY, String(Date.now()));
  } catch {
    return;
  }

  let legacy: Partial<Trip>[] = [];
  try {
    const parsed = JSON.parse(raw);
    legacy = Array.isArray(parsed) ? parsed : [];
  } catch {
    legacy = [];
  }

  let moved = 0;
  const left: Partial<Trip>[] = [];
  for (const old of legacy) {
    const trip = fromLegacy(old);
    if (!trip) continue;
    const ok = await enqueue(`"${trip.destination}" from this browser`, () => insertTrip(trip));
    if (ok) moved++;
    else left.push(old);
  }

  try {
    if (left.length) {
      // Keep only what didn't move, so the next try doesn't copy the rest twice
      if (moved) localStorage.setItem(LEGACY_KEY, JSON.stringify(left));
    } else {
      // Keep a copy for safety (it may not fit if it holds big photos; that's fine)
      try {
        localStorage.setItem(LEGACY_BACKUP_KEY, raw);
      } catch {
        /* no room */
      }
      localStorage.removeItem(LEGACY_KEY);
    }
    localStorage.removeItem(IMPORT_LOCK_KEY);
  } catch {
    /* storage unavailable */
  }

  if (moved) {
    await load();
    set({
      message: {
        kind: "info",
        text: `Moved ${moved} ${moved === 1 ? "trip" : "trips"} from this browser into your account.`,
      },
    });
  }
}

/** A trip from the old local storage, with fresh UUIDs (old ids weren't always UUIDs) */
function fromLegacy(raw: Partial<Trip>): Trip | null {
  if (!raw.destination) return null;
  const dated = !!(raw.start && raw.end);
  return {
    id: newId(),
    destination: raw.destination.slice(0, 60),
    place: raw.place ?? null,
    name: raw.name ?? null,
    start: dated ? raw.start! : null,
    end: dated ? raw.end! : null,
    party: raw.party ?? "solo",
    photo: raw.photo ?? null,
    budget: raw.budget ?? null,
    playlist: null,
    plans: (raw.plans ?? []).map((p) => ({
      ...p,
      id: newId(),
      endDay: p.endDay ?? null,
      cost: p.cost ?? null,
      booked: p.booked ?? false,
      link: p.link ?? null,
    })),
    // Plain "Things to do" entries from before the Wishlist become unscheduled activities
    todos: (raw.todos ?? []).map((t) => ({
      ...t,
      id: newId(),
      done: false,
      kind: t.kind ?? "activity",
      cost: t.cost ?? null,
      booked: t.booked ?? false,
      link: t.link ?? null,
    })),
    checklist: (raw.checklist ?? []).map((c) => ({ ...c, id: newId() })),
    members: [],
    shareLink: null,
    role: "owner",
    invites: (raw.invites ?? []).flatMap((i: Invite | string) => {
      const email = (typeof i === "string" ? i : i?.email)?.trim();
      return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? [{ id: newId(), email, token: newId() }] : [];
    }),
    createdAt: raw.createdAt ?? new Date().toISOString(),
  };
}

// ------------------------------------------------------------------------------------------------
// React hooks
// ------------------------------------------------------------------------------------------------

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getState = () => state;
const serverState: State = { status: "idle", trips: EMPTY, incoming: NO_INVITES, message: null };

function useStore(): State {
  return useSyncExternalStore(subscribe, getState, () => serverState);
}

export function useTrips(): Trip[] {
  return useStore().trips;
}

export function useTrip(id: string | undefined): Trip | undefined {
  return useStore().trips.find((t) => t.id === id);
}

/** True once trips have loaded, so pages can tell "still loading" from "not found" */
export function useHydrated(): boolean {
  return useStore().status === "ready";
}

/** An error or notice to show (save failed, trips moved from this browser, …) */
export function useStoreMessage(): [StoreMessage | null, () => void] {
  return [useStore().message, () => set({ message: null })];
}

/** Email invites waiting for the signed-in person */
export function useIncomingInvites(): IncomingInvite[] {
  return useStore().incoming;
}

/** The trip created most recently in this session, used to animate its card in. */
export function getLastCreatedId() {
  return lastCreatedId;
}
export function clearLastCreatedId() {
  lastCreatedId = null;
}
