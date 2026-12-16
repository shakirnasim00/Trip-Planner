# nextstop

Plan trips with the people you're going with. Live at https://trip-planner-henna-xi.vercel.app
(the repository keeps its original Trip-Planner name).

Built with **Next.js 16 (App Router) + TypeScript**, styled with CSS Modules.

## Getting started

Requires Node 20.9+ (Node 22 recommended — see `.nvmrc`).

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and publishable key
npm run dev
```

Then open http://localhost:3000. You'll be asked to sign in first.

The database schema lives in `supabase/migrations/`; run each file in order in the Supabase SQL Editor.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Type-check without building |

## Pages

| Route | Page |
| --- | --- |
| `/` | Your trips — trip cards and the Plan a New Trip button |
| `/trips/new` | New-trip flow: destination → dates → group size → photo |
| `/trips/[id]` | Trip details — title, photo, dates (editable), who's going, budget calculator, Wishlist, Before You Go checklist, Add activity |
| `/trips/[id]/itinerary` | Itinerary — day-by-day calendar, Add activity (flight / accommodation / activity / road), Play it by Ear |

## Project structure

```
src/
  app/                      Routes (App Router)
    globals.css             Design tokens: colours, font, shadows
    page.tsx                Home
    trips/new/page.tsx      New-trip flow
    trips/[id]/page.tsx     Trip details
    trips/[id]/itinerary/   Itinerary (day-by-day calendar)
  components/
    Header.tsx              Top bar (logo + account / Exit)
    TripCard.tsx            Home trip card + Plan a New Trip button
    TripCover.tsx           Trip photo, or generated landscape art
    icons.tsx               All SVG icons
    planner/                New-trip flow steps (calendar, party picker, photo drop)
    trip/                   Trip details sections (budget, Wishlist, Before You Go, who's going, invite + dates dialogs)
    itinerary/              Day calendar, Add activity dialog, Play it by Ear
  lib/
    tripStore.ts            <- all trip data reads/writes go through here
    types.ts                Trip, Plan, Todo (Wishlist), ChecklistItem, Invite, Party
    dates.ts, money.ts      Formatting helpers
    image.ts                Shrinks uploaded photos
    cover.ts                Generated cover art
```

## Theming

Brand colours live in `src/app/globals.css`:

```css
--brand: #1F3A68;             /* navy — logo */
--cta: linear-gradient(...);  /* primary buttons */
```

Font is DM Sans, self-hosted via `@fontsource-variable/dm-sans`.

## Data

Trips live in Supabase (tables in `supabase/migrations/0001_init.sql`); cover photos go to the
private `trip-photos` bucket. Every read and write goes through `src/lib/tripStore.ts` (`useTrips`,
`useTrip`, `addTrip`, `updateTrip`, `removeTrip`): the page updates at once, changes are written
in the background, and a failed write is undone with a message. Changes from other people on a
trip arrive live through Supabase Realtime.

Trips saved in the browser before sign-in existed (`localStorage` key `tripplanner.trips`) are
moved into the account the first time someone signs in on that browser.

## Next up

Done: itinerary, editing, budget, destination suggestions, sign-in (Google or email), trips and
photos in Supabase, Vercel deploy, invites (share links and email, join or decline), Who's going
pictures, Spotify playlist card, nextstop branding.

App features
- [ ] Drag plans on the itinerary to another time or day
- Spotify Option B (search and add songs in the app) is shelved: since Feb 2026 Spotify caps development-mode apps at 5 connected accounts and requires the owner to have Premium. The paste-a-link card stays.

Before sharing more widely
- [ ] Custom domain (Hostinger → Vercel), then update Supabase Site URL and Redirect URLs
- [ ] Real invite emails, sent automatically (needs the domain, then an email service such as Resend)
- [ ] Sign-up and reset emails from our own sender (same email service; Supabase's default is rate-limited)
- [x] Destination search through our own `/api/places` route: Geoapify (key in `GEOAPIFY_API_KEY`), Photon as backup

Small fixes
- [ ] On a phone with no trips, a stray › arrow shows beside "Plan a New Trip"

Good to know: Supabase's free plan pauses a project after about a week with no activity.
If trips stop loading, sign in to supabase.com and press Restore.
