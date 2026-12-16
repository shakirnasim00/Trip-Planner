/**
 * Destination suggestions while typing. The browser asks our own /api/places route, which asks
 * Geoapify (with our key) and falls back to Photon, so a provider outage or a key never reaches
 * the browser.
 */
import type { TripPlace } from "./types";

/** One row in the dropdown, plus the place data saved on the trip when it's picked */
export interface PlaceSuggestion {
  id: string;
  /** Grey second line, e.g. "Kyoto Prefecture, Japan" */
  detail: string;
  place: TripPlace;
}

/** Throws when suggestions can't be fetched; the person can still type any destination. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetch(`/api/places?q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  const data = (await res.json()) as { suggestions?: PlaceSuggestion[] };
  if (!Array.isArray(data.suggestions)) throw new Error("Place search failed");
  return data.suggestions;
}
