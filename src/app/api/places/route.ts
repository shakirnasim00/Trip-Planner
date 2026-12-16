import { NextResponse, type NextRequest } from "next/server";
import { searchGeoapify, searchPhoton } from "@/lib/placeProviders";
import type { PlaceSuggestion } from "@/lib/places";

/**
 * GET /api/places?q=kyo → { suggestions, source }
 * Asks Geoapify first (when GEOAPIFY_API_KEY is set), then Photon. Signed-in visitors only: the
 * proxy sends everyone else to /login, which keeps strangers from using up the free quota.
 */

// Recent answers, so people typing the same places don't each cost a request
const cache = new Map<string, { at: number; suggestions: PlaceSuggestion[]; source: string }>();
const CACHE_MS = 1000 * 60 * 60 * 24;
const CACHE_MAX = 500;

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().replace(/\s+/g, " ").slice(0, 100);
  if (q.length < 2) return NextResponse.json({ suggestions: [], source: "none" });

  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return reply(hit.suggestions, hit.source);

  const apiKey = process.env.GEOAPIFY_API_KEY;
  const providers: [string, () => Promise<PlaceSuggestion[]>][] = [
    ...(apiKey ? [["geoapify", () => searchGeoapify(q, apiKey)] as [string, () => Promise<PlaceSuggestion[]>]] : []),
    ["photon", () => searchPhoton(q)],
  ];

  for (const [source, search] of providers) {
    try {
      const suggestions = await search();
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
      cache.set(key, { at: Date.now(), suggestions, source });
      return reply(suggestions, source);
    } catch (error) {
      console.warn(`Place search via ${source} failed:`, error instanceof Error ? error.message : error);
    }
  }
  return NextResponse.json({ error: "Place suggestions are unavailable right now." }, { status: 503 });
}

function reply(suggestions: PlaceSuggestion[], source: string) {
  // The browser may reuse an answer for an hour
  return NextResponse.json({ suggestions, source }, { headers: { "Cache-Control": "private, max-age=3600" } });
}
