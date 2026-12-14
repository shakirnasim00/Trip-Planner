"use client";

import { useEffect, useRef, useState } from "react";
import { updateTrip } from "@/lib/tripStore";
import type { Trip, TripPlace } from "@/lib/types";
import { CloseIcon } from "../icons";
import DestinationStep from "../planner/DestinationStep";
import styles from "./TripDetails.module.css";

interface Props {
  trip: Trip;
  open: boolean;
  onClose: () => void;
}

/** Rename the trip's destination, with the same place suggestions as creating a trip */
export default function DestinationDialog({ trip, open, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(trip.destination);
  const [place, setPlace] = useState<TripPlace | null>(trip.place);
  // Remount the search each time so it starts closed and focused
  const [session, setSession] = useState(0);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setValue(trip.destination);
      setPlace(trip.place);
      setSession((s) => s + 1);
      dialog.showModal();
      document.body.style.overflow = "hidden";
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, trip.destination, trip.place]);

  useEffect(() => () => void (document.body.style.overflow = ""), []);

  const destination = value.trim().replace(/\s+/g, " ");
  const unchanged = destination === trip.destination && place === trip.place;

  function save() {
    if (!destination) return;
    if (!unchanged) {
      updateTrip(trip.id, { destination, place: place?.label === destination ? place : null });
    }
    ref.current?.close();
  }

  return (
    <dialog
      ref={ref}
      className={styles.modal}
      aria-labelledby="destination-title"
      onClose={() => {
        document.body.style.overflow = "";
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <div className={styles.modalHead}>
        <button className={styles.modalClose} aria-label="Close" onClick={() => ref.current?.close()}>
          <CloseIcon />
        </button>
        <h2 id="destination-title">Change destination</h2>
      </div>
      <div className={styles.modalBody}>
        <p className={styles.modalLead}>Where is this trip headed?</p>
        <DestinationStep
          key={session}
          value={value}
          onChange={(v, p) => {
            setValue(v);
            setPlace(p);
          }}
          onSubmit={save}
          hideGo
          inlineList
        />
        <div className={styles.formRow}>
          <button className={styles.textBtn} onClick={() => ref.current?.close()}>
            Cancel
          </button>
          <button className={styles.saveBtn} disabled={!destination || unchanged} onClick={save}>
            Save
          </button>
        </div>
      </div>
    </dialog>
  );
}
