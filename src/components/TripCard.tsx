"use client";

import Link from "next/link";
import { useRef, type PointerEvent } from "react";
import { shortRange } from "@/lib/dates";
import { PARTY_LABEL, type Trip } from "@/lib/types";
import TripCover from "./TripCover";
import { CalendarIcon, CloseIcon, PartyIcon, PlusIcon } from "./icons";
import styles from "./TripCard.module.css";

interface TripCardProps {
  trip: Trip;
  isNew?: boolean;
  /** Asks to delete the trip; the home page confirms first */
  onRemove: () => void;
}

// Tilt: the card leans toward the cursor in 3D, with a soft shine where the cursor is
const MAX_TILT = 4; // degrees at the card's edge

export default function TripCard({ trip, isNew, onRemove }: TripCardProps) {
  const ref = useRef<HTMLElement>(null);
  const frame = useRef(0);

  function onMove(e: PointerEvent<HTMLElement>) {
    // Mouse and pen only: on touch screens a tilt would fight with scrolling
    if (e.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const card = ref.current;
    if (!card) return;
    const { left, top, width, height } = card.getBoundingClientRect();
    const x = (e.clientX - left) / width; // 0 → 1 across
    const y = (e.clientY - top) / height; // 0 → 1 down
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      card.dataset.tilting = "";
      card.style.setProperty("--rx", `${((0.5 - y) * 2 * MAX_TILT).toFixed(2)}deg`);
      card.style.setProperty("--ry", `${((x - 0.5) * 2 * MAX_TILT).toFixed(2)}deg`);
      card.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
      card.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
    });
  }

  function onLeave() {
    const card = ref.current;
    if (!card) return;
    cancelAnimationFrame(frame.current);
    delete card.dataset.tilting;
    for (const v of ["--rx", "--ry", "--gx", "--gy"]) card.style.removeProperty(v);
  }

  return (
    <article
      ref={ref}
      className={`${styles.card} ${isNew ? styles.isNew : ""}`}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <TripCover trip={trip} className={styles.cover} />
      {/* A blurred copy of the cover (not backdrop-filter, which loses its fade mask while tilted) */}
      <div className={styles.glass} aria-hidden>
        <TripCover trip={trip} className={styles.glassCover} />
      </div>
      <div className={styles.shine} aria-hidden />
      <button
        className={styles.remove}
        onClick={onRemove}
        aria-label={`${trip.role === "editor" ? "Leave" : "Delete"} ${trip.name || trip.destination} trip`}
      >
        <CloseIcon />
      </button>
      <div className={styles.body}>
        <h3 className={styles.title}>{trip.name || trip.destination}</h3>
        <div className={styles.chips}>
          <span className={styles.tag}>
            <CalendarIcon />
            {trip.start && trip.end ? shortRange(trip.start, trip.end) : "Dates not set"}
          </span>
          <span className={styles.tag}>
            <PartyIcon party={trip.party} strokeWidth={2.6} />
            {PARTY_LABEL[trip.party]}
          </span>
        </div>
        <Link href={`/trips/${trip.id}`} className={styles.explore}>
          Explore Trip
        </Link>
      </div>
    </article>
  );
}

export function NewTripButton() {
  return (
    <Link href="/trips/new" className={styles.newTrip}>
      <span className={styles.plus}>
        <PlusIcon />
      </span>
      Plan a New Trip
    </Link>
  );
}

