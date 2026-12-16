/**
 * Server-only: turns Geoapify and Photon search results into dropdown suggestions.
 * The mappers are pure so they're easy to test; the fetchers add the API key and a timeout.
 */
import type { PlaceSuggestion } from "./places";

const MAX = 6;
const TIMEOUT_MS = 4000;

// ------------------------------------------------------------------------------------------------
// Geoapify (primary): https://apidocs.geoapify.com/docs/geocoding/address-autocomplete/
// ------------------------------------------------------------------------------------------------

interface GeoapifyResult {
  name?: string;
  city?: string;
  county?: string;
  state?: string;
  country?: string;
  country_code?: string;
  lat?: number;
  lon?: number;
  result_type?: string;
  place_id?: string;
  datasource?: { url?: string };
  bbox?: { lon1: number; lat1: number; lon2: number; lat2: number };
}

// Streets, buildings and postcodes aren't trip destinations
const SKIP_TYPES = new Set(["street", "building", "postcode"]);

export function fromGeoapify(data: { results?: GeoapifyResult[] }): PlaceSuggestion[] {
  const out: PlaceSuggestion[] = [];
  const seen = new Set<string>();
  for (const r of data.results ?? []) {
    if (r.result_type && SKIP_TYPES.has(r.result_type)) continue;
    const name = r.name || r.city || r.county || r.state || r.country;
    if (!name || typeof r.lat !== "number" || typeof r.lon !== "number") continue;
    const detail = detailFor(name, [r.city, r.county, r.state, r.country]);
    const key = `${name}|${detail}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    // OpenStreetMap results link to their OSM object; keep the same "R123" id Photon gave
    const osm = r.datasource?.url?.match(/openstreetmap\.org\/(node|way|relation)\/(\d+)/);
    const osmId = osm ? `${osm[1][0].toUpperCase()}${osm[2]}` : null;
    const b = r.bbox;
    out.push({
      id: osmId ?? r.place_id ?? `${key}|${out.length}`,
      detail,
      place: {
        name,
        label: labelFor(name, r.country),
        region: r.state && r.state !== name ? r.state : null,
        country: r.country ?? null,
        countryCode: r.country_code ? r.country_code.toUpperCase() : null,
        lat: r.lat,
        lon: r.lon,
        bounds: b
          ? [Math.min(b.lon1, b.lon2), Math.min(b.lat1, b.lat2), Math.max(b.lon1, b.lon2), Math.max(b.lat1, b.lat2)]
          : null,
        type: r.result_type ?? null,
        osmId,
      },
    });
    if (out.length === MAX) break;
  }
  return out;
}

export async function searchGeoapify(q: string, apiKey: string): Promise<PlaceSuggestion[]> {
  const params = new URLSearchParams({ text: q, lang: "en", limit: "10", format: "json", apiKey });
  const res = await fetch(`https://api.geoapify.com/v1/geocode/autocomplete?${params}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Geoapify ${res.status}`);
  return fromGeoapify(await res.json());
}

// ------------------------------------------------------------------------------------------------
// Photon (backup, free, no key): https://photon.komoot.io
// ------------------------------------------------------------------------------------------------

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

// Leave out streets and house numbers; keep cities, regions, countries and named places like parks
const PHOTON_LAYERS = ["city", "district", "locality", "county", "state", "country", "other"];

export function fromPhoton(data: { features?: PhotonFeature[] }): PlaceSuggestion[] {
  const out: PlaceSuggestion[] = [];
  const seen = new Set<string>();
  for (const { geometry, properties: p } of data.features ?? []) {
    const [lon, lat] = geometry?.coordinates ?? [];
    if (!p.name || typeof lat !== "number" || typeof lon !== "number") continue;
    const detail = detailFor(p.name, [p.city, p.county, p.state, p.country]);
    const key = `${p.name}|${detail}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const osmId = p.osm_type && p.osm_id != null ? `${p.osm_type}${p.osm_id}` : null;
    const e = p.extent;
    out.push({
      id: osmId ?? `${key}|${out.length}`,
      detail,
      place: {
        name: p.name,
        label: labelFor(p.name, p.country),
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
    if (out.length === MAX) break;
  }
  return out;
}

export async function searchPhoton(q: string): Promise<PlaceSuggestion[]> {
  const params = new URLSearchParams({ q, limit: "8", lang: "en" });
  for (const layer of PHOTON_LAYERS) params.append("layer", layer);
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Photon ${res.status}`);
  return fromPhoton(await res.json());
}

// ------------------------------------------------------------------------------------------------

/** Grey second line: the place's city, county, state and country, without repeats or its own name */
function detailFor(name: string, parts: (string | undefined)[]): string {
  return parts
    .filter((part, i, all): part is string => !!part && part !== name && all.indexOf(part) === i)
    .join(", ");
}

/** What the destination is set to when picked, e.g. "Kyoto, Japan" */
function labelFor(name: string, country: string | undefined): string {
  return (country && country !== name ? `${name}, ${country}` : name).slice(0, 60);
}
