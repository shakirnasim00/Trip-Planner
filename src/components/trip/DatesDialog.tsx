"use client";

import { useEffect, useRef, useState } from "react";
import { updateTrip } from "@/lib/tripStore";
import type { Todo, Trip } from "@/lib/types";
import { CloseIcon } from "../icons";
import DateRangeCalendar from "../planner/DateRangeCalendar";
import styles from "./TripDetails.module.css";

interface Props {
  trip: Trip;
  open: boolean;
  onClose: () => void;
}

/** Change a trip's dates after it's been created. */
export default function DatesDialog({ trip, open, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [notSure, setNotSure] = useState(false);
  // Remounts the calendar on each open so it starts on the trip's month
  const [session, setSession] = useState(0);

  // Same native <dialog> pattern as InviteDialog: dimmed backdrop and focus trapping for free
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStart(trip.start);
      setEnd(trip.end);
      setNotSure(false); // even for an undated trip: they opened this to pick dates
      setSession((n) => n + 1);
      dialog.showModal();
      document.body.style.overflow = "hidden";
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, trip.start, trip.end]);

  useEffect(() => () => void (document.body.style.overflow = ""), []);

  function handleClose() {
    document.body.style.overflow = "";
    onClose();
  }

  const nextStart = notSure ? null : start;
  const nextEnd = notSure ? null : end;
  // Calendar plans that would land outside the new dates go to Play it by Ear instead of disappearing
  const outside = trip.plans.filter((p) => !nextStart || !nextEnd || p.day < nextStart || p.day > nextEnd);
  const ready = notSure || (start && end);
  const unchanged = nextStart === trip.start && nextEnd === trip.end;

  function save() {
    if (!ready) return;
    const moved: Todo[] = outside.map((p) => ({
      id: p.id,
      text: p.title,
      done: false,
      kind: p.kind,
      cost: p.cost,
      booked: p.booked,
      link: p.link,
    }));
    updateTrip(trip.id, {
      start: nextStart,
      end: nextEnd,
      // A multi-day plan that starts inside the new dates but runs past them is cut short at the new last day
      plans: trip.plans
        .filter((p) => !outside.includes(p))
        .map((p) => (p.endDay && nextEnd && p.endDay > nextEnd ? { ...p, endDay: nextEnd > p.day ? nextEnd : null } : p)),
      todos: [...trip.todos, ...moved],
    });
    ref.current?.close();
  }

  return (
    <dialog
      ref={ref}
      className={`${styles.modal} ${styles.datesModal}`}
      aria-labelledby="dates-title"
      onClose={handleClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <div className={styles.modalHead}>
        <button className={styles.modalClose} aria-label="Close" onClick={() => ref.current?.close()}>
          <CloseIcon />
        </button>
        <h2 id="dates-title">{trip.start ? "Change dates" : "Add dates"}</h2>
      </div>
      <div className={styles.modalBody}>
        {open && session > 0 && (
          <DateRangeCalendar
            key={session}
            start={start}
            end={end}
            notSure={notSure}
            onChange={(s, e) => {
              setStart(s);
              setEnd(e);
            }}
            onNotSureChange={setNotSure}
          />
        )}
        {ready && !unchanged && outside.length > 0 && (
          <p className={styles.datesWarn}>
            {outside.length === 1 ? "1 plan falls" : `${outside.length} plans fall`} outside these dates and will move to
            Play it by Ear, so you can reschedule {outside.length === 1 ? "it" : "them"}.
          </p>
        )}
        <div className={styles.formRow}>
          <button className={styles.textBtn} onClick={() => ref.current?.close()}>
            Cancel
          </button>
          <button className={styles.saveBtn} disabled={!ready || unchanged} onClick={save}>
            Save dates
          </button>
        </div>
      </div>
    </dialog>
  );
}
