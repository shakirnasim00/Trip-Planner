export type Party = "solo" | "duo" | "group";

/**
 * An unscheduled itinerary item: "Play it by Ear" on the itinerary, "Wishlist" on the trip page.
 * Stored as `todos` so trips saved before the rename still load.
 */
export interface Todo {
  id: string;
  text: string;
  /** Left over from the old "Things to do" checklist; no longer shown */
  done: boolean;
  kind: PlanKind;
  /** Cost in CAD, or null if not entered */
  cost: number | null;
  /** Whether it's been paid for / reserved */
  booked: boolean;
  /** Booking or info link (http/https), or null */
  link: string | null;
}

export type PlanKind = "flight" | "stay" | "road" | "event" | "activity" | "food";

/** Something scheduled on the itinerary. Plans with no day go to the trip's todos instead. */
export interface Plan {
  id: string;
  kind: PlanKind;
  title: string;
  /** ISO date (yyyy-mm-dd) within the trip */
  day: string;
  /** Last day of a multi-day plan (all-day plans only), or null for a single day */
  endDay: string | null;
  /** "HH:MM" (24h), or null for an all-day plan */
  start: string | null;
  /** "HH:MM" (24h); null means it shows as one hour long */
  end: string | null;
  /** Cost in CAD, or null if not entered. Not shown on the calendar. */
  cost: number | null;
  /** Whether it's been paid for / reserved; shown in the budget card */
  booked: boolean;
  /** Booking or info link (http/https), or null */
  link: string | null;
}

/** A "Before You Go" to-do, like packing or booking travel insurance */
export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

/** An email invite that hasn't been answered yet */
export interface Invite {
  id: string;
  email: string;
  /** The secret part of their invite link: /invite/{token} */
  token: string;
}

/** The trip's "anyone with the link can join" invite */
export interface ShareLink {
  id: string;
  token: string;
}

/** An email invite waiting for the signed-in person (shown on their home page) */
export interface IncomingInvite {
  token: string;
  tripId: string;
  title: string;
  destination: string;
  start: string | null;
  end: string | null;
  party: Party;
  invitedByName: string | null;
  invitedByAvatar: string | null;
}

/** The map place behind a trip's destination, when it was picked from the suggestions */
export interface TripPlace {
  /** e.g. "Kyoto" */
  name: string;
  /** What the destination was set to, e.g. "Kyoto, Japan" */
  label: string;
  /** State, province or prefecture */
  region: string | null;
  country: string | null;
  /** ISO 3166-1 alpha-2, upper case, e.g. "JP" */
  countryCode: string | null;
  lat: number;
  lon: number;
  /** [west, south, east, north] in degrees, when the place is an area */
  bounds: [number, number, number, number] | null;
  /** city, state, country, … as OpenStreetMap classifies it */
  type: string | null;
  /** OpenStreetMap id, e.g. "R357794" */
  osmId: string | null;
}

/** Someone who has joined the trip (the creator included) */
export interface Member {
  userId: string;
  name: string;
  /** Profile picture URL, or null to show their initial */
  avatar: string | null;
  role: "owner" | "editor";
}

export interface Trip {
  id: string;
  destination: string;
  /** Set when the destination was picked from the place suggestions; null for free text */
  place: TripPlace | null;
  /** Custom title, e.g. "Switzerland Extravaganza"; null shows the default "Trip to {destination}" */
  name: string | null;
  /** ISO date (yyyy-mm-dd), or null when the user picked "I'm not sure yet" */
  start: string | null;
  end: string | null;
  party: Party;
  /** Compressed JPEG data URL for now; becomes a storage URL once uploads exist */
  photo: string | null;
  /** Total budget in CAD */
  budget: number | null;
  /** Spotify playlist link (https://open.spotify.com/playlist/…), or null */
  playlist: string | null;
  todos: Todo[];
  plans: Plan[];
  checklist: ChecklistItem[];
  invites: Invite[];
  /** People on the trip, in the order they joined. Read-only: changed by joining, not by updateTrip. */
  members: Member[];
  /** The share link, if one is turned on */
  shareLink: ShareLink | null;
  /** Your role on this trip: owners can delete it and remove people */
  role: "owner" | "editor";
  createdAt: string;
}

export const PARTY_LABEL: Record<Party, string> = {
  solo: "Solo",
  duo: "Duo",
  group: "Group",
};

export const PLAN_LABEL: Record<PlanKind, string> = {
  flight: "Flight",
  stay: "Stay",
  road: "Road",
  event: "Event",
  activity: "Activity",
  food: "Food",
};

/** The trip's heading: its custom name, or "Trip to {destination}" */
export function tripTitle(trip: Pick<Trip, "name" | "destination">): string {
  return trip.name || `Trip to ${trip.destination}`;
}
