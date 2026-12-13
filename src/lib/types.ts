export type Party = "solo" | "duo" | "group";

export interface Todo {
  id: string;
  text: string;
  done: boolean;
  /** Set when added from the itinerary as "Not sure when"; these show under Play it by Ear */
  kind?: PlanKind;
  /** Cost in CAD, when it came from an unscheduled itinerary plan with a cost entered */
  cost?: number | null;
  /** Itinerary items only: whether it's been paid for / reserved */
  booked?: boolean;
  /** Itinerary items only: booking or info link (http/https) */
  link?: string | null;
}

export type PlanKind = "flight" | "stay" | "activity" | "road";

/** Something scheduled on the itinerary. Plans with no day go to the trip's todos instead. */
export interface Plan {
  id: string;
  kind: PlanKind;
  title: string;
  /** ISO date (yyyy-mm-dd) within the trip */
  day: string;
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

export interface Invite {
  id: string;
  email: string;
}

export interface Trip {
  id: string;
  destination: string;
  /** ISO date (yyyy-mm-dd), or null when the user picked "I'm not sure yet" */
  start: string | null;
  end: string | null;
  party: Party;
  /** Compressed JPEG data URL for now; becomes a storage URL once uploads exist */
  photo: string | null;
  /** Total budget in CAD */
  budget: number | null;
  todos: Todo[];
  plans: Plan[];
  invites: Invite[];
  createdAt: string;
}

export const PARTY_LABEL: Record<Party, string> = {
  solo: "Solo",
  duo: "Duo",
  group: "Group",
};

export const PLAN_LABEL: Record<PlanKind, string> = {
  flight: "Flight",
  stay: "Accommodation",
  activity: "Activity",
  road: "Road",
};
