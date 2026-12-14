"use client";

import { useState } from "react";
import { updateTrip } from "@/lib/tripStore";
import { tripTitle, type Trip } from "@/lib/types";
import { PencilIcon } from "../icons";
import styles from "./TripDetails.module.css";

/**
 * The trip heading. Tap it to give the trip a custom name; this never changes the destination.
 * Clearing the name goes back to the default "Trip to {destination}".
 */
export default function TripTitle({ trip }: { trip: Trip }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const fallback = `Trip to ${trip.destination}`;

  function open() {
    setValue(tripTitle(trip));
    setEditing(true);
  }

  function save() {
    const name = value.trim().replace(/\s+/g, " ");
    updateTrip(trip.id, { name: name && name !== fallback ? name : null });
    setEditing(false);
  }

  if (!editing) {
    return (
      <h1 className={styles.title}>
        <button className={styles.titleBtn} onClick={open} aria-label={`${tripTitle(trip)}. Rename trip`}>
          {tripTitle(trip)}
          <PencilIcon className={styles.pencil} />
        </button>
      </h1>
    );
  }

  return (
    <div className={styles.titleEdit}>
      <input
        className={styles.titleInput}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        aria-label="Trip name"
        maxLength={60}
        placeholder={fallback}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") setEditing(false);
        }}
      />
      <div className={styles.titleActions}>
        {trip.name && (
          <button className={styles.textBtn} onClick={() => setValue(fallback)}>
            Use default
          </button>
        )}
        <button className={styles.textBtn} onClick={() => setEditing(false)}>
          Cancel
        </button>
        <button className={styles.saveBtn} onClick={save}>
          Save
        </button>
      </div>
    </div>
  );
}
