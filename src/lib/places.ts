/**
 * Destination suggestions from Photon (photon.komoot.io): a free, key-less place search built on
 * OpenStreetMap that's designed for search-as-you-type. Called straight from the browser.
 */

export interface Place {
  id: string;
  /** What goes in the destination field, e.g. "Kyoto, Japan" */
  label: string;
  /** Main line in the dropdown, e.g. "Kyoto" */
  name: string;
  /** Grey second line, e.g. "Kyoto Prefecture, Japan" */
  detail: string;
}

interface PhotonFeature {
  properties: {
    osm_type?: string;
    osm_id?: number;
    name?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    type?: string;
  };
}

const ENDPOINT = "https://photon.komoot.io/api/";
// Leave out streets and house numbers; keep cities, regions, countries and named places like parks
const LAYERS = ["city", "district", "locality", "county", "state", "country", "other"];

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const params = new URLSearchParams({ q, limit: "8", lang: "en" });
  for (const layer of LAYERS) params.append("layer", layer);
  const res = await fetch(`${ENDPOINT}?${params}`, { signal });
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  const data = (await res.json()) as { features?: PhotonFeature[] };

  const seen = new Set<string>();
  const places: Place[] = [];
  for (const { properties: p } of data.features ?? []) {
    if (!p.name) continue;
    const parts = [p.city, p.county, p.state, p.country].filter(
      (part, i, all): part is string => !!part && part !== p.name && all.indexOf(part) === i,
    );
    const detail = parts.join(", ");
    const label = p.country && p.country !== p.name ? `${p.name}, ${p.country}` : p.name;
    const key = `${p.name}|${detail}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    places.push({ id: `${p.osm_type ?? ""}${p.osm_id ?? places.length}`, label: label.slice(0, 60), name: p.name, detail });
    if (places.length === 6) break;
  }
  return places;
}
