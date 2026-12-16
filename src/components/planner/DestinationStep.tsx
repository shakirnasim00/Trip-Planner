"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { searchPlaces, type PlaceSuggestion } from "@/lib/places";
import type { TripPlace } from "@/lib/types";
import { ArrowRight, SearchIcon } from "../icons";
import styles from "./Planner.module.css";

interface Props {
  value: string;
  /** place is set when a suggestion was picked, and null for anything typed */
  onChange: (value: string, place: TripPlace | null) => void;
  onSubmit: () => void;
}

/**
 * Destination search with place suggestions. Suggestions are optional: whatever the person types
 * can always be used as-is, so a missing or unreachable place search never blocks them.
 */
export default function DestinationStep({ value, onChange, onSubmit }: Props) {
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Suggestions couldn't be fetched (both place searches down): say so, typing still works
  const [unavailable, setUnavailable] = useState(false);
  // The text we last searched for. Starts empty so a prefilled value doesn't pop the list open,
  // and isn't updated on a pick so picking doesn't search again
  const [query, setQuery] = useState("");

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setPlaces([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      searchPlaces(q, ctrl.signal)
        .then((found) => {
          setPlaces(found);
          setActive(-1);
          setLoading(false);
          setUnavailable(false);
        })
        .catch(() => {
          if (ctrl.signal.aborted) return;
          setPlaces([]);
          setLoading(false);
          setUnavailable(true);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  // Close when clicking anywhere else
  useEffect(() => {
    function onDown(e: PointerEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  // Skeleton rows while the first results load; after that, keep the last results until new ones land
  const skeleton = loading && places.length === 0;
  const showList = open && (places.length > 0 || skeleton);

  function pick({ place }: PlaceSuggestion) {
    onChange(place.label, place);
    setPlaces([]);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && places.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % places.length);
    } else if (e.key === "ArrowUp" && places.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i <= 0 ? places.length - 1 : i - 1));
    } else if (e.key === "Escape" && showList) {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (showList && active >= 0 && places[active]) pick(places[active]);
      else onSubmit();
    }
  }

  return (
    <div className={styles.destination} ref={boxRef}>
      <div className={styles.search}>
        <SearchIcon className={styles.searchIcon} />
        <input
          autoFocus
          type="text"
          value={value}
          maxLength={60}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search destinations"
          aria-label="Destination"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          onChange={(e) => {
            onChange(e.target.value, null);
            setQuery(e.target.value);
            setLoading(e.target.value.trim().length >= 2);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <button className={styles.searchGo} aria-label="Continue" disabled={!value.trim()} onClick={onSubmit}>
          <ArrowRight />
        </button>
      </div>

      {unavailable && open && !loading && query.trim().length >= 2 && (
        <p className={styles.searchNote} role="status">
          Suggestions aren&apos;t available right now. Type your destination and press Next.
        </p>
      )}

      {showList && (
        <ul
          className={styles.suggestions}
          id={listId}
          role="listbox"
          aria-label="Suggested destinations"
          aria-busy={skeleton}
        >
          {skeleton &&
            [0, 1, 2].map((i) => (
              <li key={i} className={styles.suggestion} aria-hidden>
                <span className={`${styles.pin} ${styles.shimmer}`} />
                <span className={styles.suggestionText}>
                  <span className={`${styles.bar} ${styles.shimmer}`} style={{ width: `${[42, 30, 36][i]}%` }} />
                  <span className={`${styles.bar} ${styles.barSmall} ${styles.shimmer}`} style={{ width: `${[58, 44, 50][i]}%` }} />
                </span>
              </li>
            ))}
          {places.map((suggestion, i) => (
            <li
              key={suggestion.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`${styles.suggestion} ${i === active ? styles.suggestionActive : ""}`}
              // pointerdown so the pick lands before the input loses focus
              onPointerDown={(e) => {
                e.preventDefault();
                pick(suggestion);
              }}
              onPointerMove={() => setActive(i)}
            >
              <span className={styles.pin} aria-hidden>
                <PinIcon />
              </span>
              <span className={styles.suggestionText}>
                <strong>{suggestion.place.name}</strong>
                {suggestion.detail && <span>{suggestion.detail}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}
