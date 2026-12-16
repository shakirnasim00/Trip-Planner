import type { SVGProps } from "react";
import type { Party, PlanKind } from "@/lib/types";

type P = SVGProps<SVGSVGElement>;
const base = { viewBox: "0 0 32 32", "aria-hidden": true } as const;

/** nextstop's mark: a navigation arrow pointing up and to the right */
export const LogoMark = (p: P) => (
  <svg {...base} fill="currentColor" stroke="currentColor" strokeWidth={2.6} strokeLinejoin="round" {...p}>
    <path d="M28 4.2 4.4 14.4l10.3 3.4 3.5 10.1z" />
  </svg>
);

export const AccountIcon = (p: P) => (
  <svg {...base} fill="currentColor" {...p}>
    <path d="M16 1a15 15 0 1 1 0 30 15 15 0 0 1 0-30zm0 8a5 5 0 0 0-2 9.58v2.1l-.15.03a11 11 0 0 0-6.94 4.59A13 13 0 0 0 16 29a13 13 0 0 0 9.09-3.7 11 11 0 0 0-6.94-4.59l-.15-.03v-2.1A5 5 0 0 0 16 9zm0-6a13 13 0 0 0-10.49 20.67 13 13 0 0 1 6.5-4.16v-.24a7 7 0 1 1 8 0v.24a13 13 0 0 1 6.5 4.16A13 13 0 0 0 16 3z" />
  </svg>
);

export const PlusIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" {...p}>
    <path d="M16 5v22M5 16h22" />
  </svg>
);

export const CloseIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" {...p}>
    <path d="M7 7l18 18M25 7 7 25" />
  </svg>
);

export const ChevronLeft = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M20 28 8 16 20 4" />
  </svg>
);

export const ChevronRight = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="m12 4 12 12-12 12" />
  </svg>
);

export const ArrowRight = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M6 16h20M18 8l8 8-8 8" />
  </svg>
);

export const ExternalLinkIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M18 5h9v9M27 5 14 18M23 19v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2h6" />
  </svg>
);

export const LinkIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M13.5 18.5a5 5 0 0 0 7.1 0l4.6-4.6a5 5 0 0 0-7.1-7.1l-1.4 1.4" />
    <path d="M18.5 13.5a5 5 0 0 0-7.1 0l-4.6 4.6a5 5 0 0 0 7.1 7.1l1.4-1.4" />
  </svg>
);

export const PencilIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M21.5 5.5l5 5L11 26l-6.5 1.5L6 21z" />
    <path d="M18.5 8.5l5 5" />
  </svg>
);

export const SearchIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={3} {...p}>
    <circle cx="13" cy="13" r="9" />
    <path d="M20 20l9 9" strokeLinecap="round" />
  </svg>
);

export const CalendarIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" {...p}>
    <rect x="4" y="6" width="24" height="22" rx="4" />
    <path d="M4 13h24M11 3v6M21 3v6" />
  </svg>
);

export const ItineraryIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" {...p}>
    <rect x="4" y="6" width="24" height="22" rx="4" />
    <path d="M4 13h24M11 3v6M21 3v6M10 19h5M10 23h9" />
  </svg>
);

export const CameraIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" {...p}>
    <path d="M4 10h5l2.5-4h9L23 10h5v16H4z" />
    <circle cx="16" cy="17.5" r="5" />
  </svg>
);

export const CheckIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M6 17l7 7L26 9" />
  </svg>
);

export const AvatarSilhouette = (p: P) => (
  <svg {...base} fill="currentColor" {...p}>
    <circle cx="16" cy="12.5" r="5.5" />
    <path d="M5 31c0-6.5 4.9-10.5 11-10.5S27 24.5 27 31z" />
  </svg>
);

const SoloIcon = ({ strokeWidth = 2, ...p }: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={strokeWidth} {...p}>
    <circle cx="16" cy="10" r="5" />
    <path d="M6 28c0-5.5 4.5-9 10-9s10 3.5 10 9" />
  </svg>
);

const DuoIcon = ({ strokeWidth = 2, ...p }: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={strokeWidth} {...p}>
    <circle cx="11" cy="11" r="4.5" />
    <circle cx="22" cy="11" r="4.5" />
    <path d="M2 27c0-4.8 4-8 9-8 2.2 0 4.2.6 5.6 1.7M30 27c0-4.8-4-8-8.5-8-4.8 0-8.5 3.2-8.5 8" />
  </svg>
);

const GroupIcon = ({ strokeWidth = 2, ...p }: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={strokeWidth} {...p}>
    <circle cx="16" cy="9" r="4" />
    <circle cx="7" cy="13" r="3.2" />
    <circle cx="25" cy="13" r="3.2" />
    <path d="M9 27c0-4.4 3.1-7.5 7-7.5s7 3.1 7 7.5M1.5 25.5c0-3.5 2.3-6 5.5-6 1.2 0 2.3.3 3.2.9M30.5 25.5c0-3.5-2.3-6-5.5-6-1.2 0-2.3.3-3.2.9" />
  </svg>
);

export const PartyIcon = ({ party, ...p }: P & { party: Party }) => {
  const Icon = { solo: SoloIcon, duo: DuoIcon, group: GroupIcon }[party];
  return <Icon {...p} />;
};

export const FlightIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round" {...p}>
    <path d="M16 3c1.2 0 2 1 2 2.5V12l10 6v3l-10-3v6l3 2.5V29l-5-1.5-5 1.5v-2.5l3-2.5v-6L4 21v-3l10-6V5.5C14 4 14.8 3 16 3z" />
  </svg>
);

export const StayIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M3 7v20M3 21h26v6M29 21v-5a4 4 0 0 0-4-4H14v9" />
    <circle cx="8.5" cy="15.5" r="2.5" />
  </svg>
);

export const EventIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" {...p}>
    <path d="M4 10a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6z" />
    <path d="M20 9v14" strokeDasharray="2.5 2.5" />
  </svg>
);

export const ActivityIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" {...p}>
    <path d="M16 29s-9-8.2-9-15a9 9 0 0 1 18 0c0 6.8-9 15-9 15z" />
    <circle cx="16" cy="14" r="3.2" />
  </svg>
);

export const FoodIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M9 3v8a3 3 0 0 0 6 0V3M12 3v26" />
    <path d="M23 29V3c-3 1.5-4.5 5-4.5 9.5V18H23" />
  </svg>
);

export const CarIcon = (p: P) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M4 23v-7l3.5-7.5h17L28 16v7M4 23h2.5M25.5 23H28M13.5 23h5M4 16h24" />
    <circle cx="10" cy="23" r="3" />
    <circle cx="22" cy="23" r="3" />
  </svg>
);

export const PlanIcon = ({ kind, ...p }: P & { kind: PlanKind }) => {
  const Icon = { flight: FlightIcon, stay: StayIcon, road: CarIcon, event: EventIcon, activity: ActivityIcon, food: FoodIcon }[kind];
  return <Icon {...p} />;
};

/** Spotify's logo: green circle with black sound bars */
export const SpotifyLogo = (p: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <circle cx="12" cy="12" r="11.4" fill="#000" />
    <path
      fill="#1ED760"
      d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"
    />
  </svg>
);
