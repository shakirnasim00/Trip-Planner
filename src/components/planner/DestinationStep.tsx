"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { searchPlaces, type Place } from "@/lib/places";
import { ArrowRight, SearchIcon } from "../icons";
import styles from "./Planner.module.css";

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

/**
 * Destination search with place suggestions. Suggestions are optional: whatever the person types
 * can always be used as-is, so a missing or unreachable place search never blocks them.
 */
export default function DestinationStep({ value, onChange, onSubmit }: Props) {
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // The text we last searched for; set to the picked label so picking doesn't search again
  const [query, setQuery] = useState(value);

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
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setPlaces([]);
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

  const showList = open && places.length > 0;

  function pick(place: Place) {
    onChange(place.label);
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
      if (showList && active >= 0) pick(places[active]);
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
            onChange(e.target.value);
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <button className={styles.searchGo} aria-label="Continue" disabled={!value.trim()} onClick={onSubmit}>
          <ArrowRight />
        </button>
      </div>

      {showList && (
        <ul className={styles.suggestions} id={listId} role="listbox" aria-label="Suggested destinations">
          {places.map((place, i) => (
            <li
              key={place.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`${styles.suggestion} ${i === active ? styles.suggestionActive : ""}`}
              // pointerdown so the pick lands before the input loses focus
              onPointerDown={(e) => {
                e.preventDefault();
                pick(place);
              }}
              onPointerMove={() => setActive(i)}
            >
              <span className={styles.pin} aria-hidden>
                <PinIcon />
              </span>
              <span className={styles.suggestionText}>
                <strong>{place.name}</strong>
                {place.detail && <span>{place.detail}</span>}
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
