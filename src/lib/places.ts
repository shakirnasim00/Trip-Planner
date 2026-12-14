/**
 * Destination suggestions from Photon (photon.komoot.io): a free, key-less place search built on
 * OpenStreetMap that's designed for search-as-you-type. Called straight from the browser.
 */
import type { TripPlace } from "./types";

/** One row in the dropdown, plus the place data saved on the trip when it's picked */
export interface PlaceSuggestion {
  id: string;
  /** Grey second line, e.g. "Kyoto Prefecture, Japan" */
  detail: string;
  place: TripPlace;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties: {
    osm_type?: string;
    osm_id?: number;
    name?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    type?: string;
    /** [minLon, maxLat, maxLon, minLat] */
    extent?: [number, number, number, number];
  };
}

const ENDPOINT = "https://photon.komoot.io/api/";
// Leave out streets and house numbers; keep cities, regions, countries and named places like parks
const LAYERS = ["city", "district", "locality", "county", "state", "country", "other"];

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const params = new URLSearchParams({ q, limit: "8", lang: "en" });
  for (const layer of LAYERS) params.append("layer", layer);
  const res = await fetch(`${ENDPOINT}?${params}`, { signal });
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  const data = (await res.json()) as { features?: PhotonFeature[] };

  const seen = new Set<string>();
  const out: PlaceSuggestion[] = [];
  for (const { geometry, properties: p } of data.features ?? []) {
    const [lon, lat] = geometry?.coordinates ?? [];
    if (!p.name || typeof lat !== "number" || typeof lon !== "number") continue;
    const parts = [p.city, p.county, p.state, p.country].filter(
      (part, i, all): part is string => !!part && part !== p.name && all.indexOf(part) === i,
    );
    const detail = parts.join(", ");
    const key = `${p.name}|${detail}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const label = (p.country && p.country !== p.name ? `${p.name}, ${p.country}` : p.name).slice(0, 60);
    const osmId = p.osm_type && p.osm_id != null ? `${p.osm_type}${p.osm_id}` : null;
    const e = p.extent;
    out.push({
      id: osmId ?? `${key}|${out.length}`,
      detail,
      place: {
        name: p.name,
        label,
        region: p.state && p.state !== p.name ? p.state : null,
        country: p.country ?? null,
        countryCode: p.countrycode ? p.countrycode.toUpperCase() : null,
        lat,
        lon,
        bounds: e ? [e[0], e[3], e[2], e[1]] : null,
        type: p.type ?? null,
        osmId,
      },
    });
    if (out.length === 6) break;
  }
  return out;
}
