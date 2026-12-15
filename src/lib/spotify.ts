/**
 * Spotify playlist links. Accepts what Spotify's Share → Copy link gives (with or without the
 * ?si= tracking bit or an /intl-xx/ part) and spotify:playlist: URIs. Returns the clean link, or null.
 */
export function parsePlaylistLink(input: string): string | null {
  const raw = input.trim();
  const uri = raw.match(/^spotify:playlist:([A-Za-z0-9]{10,40})$/);
  if (uri) return `https://open.spotify.com/playlist/${uri[1]}`;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (url.hostname !== "open.spotify.com") return null;
    const m = url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?playlist\/([A-Za-z0-9]{10,40})\/?$/i);
    return m ? `https://open.spotify.com/playlist/${m[1]}` : null;
  } catch {
    return null;
  }
}

/** The embeddable player for a clean playlist link */
export function playlistEmbedUrl(link: string): string {
  return link.replace("open.spotify.com/playlist/", "open.spotify.com/embed/playlist/") + "?utm_source=generator";
}
