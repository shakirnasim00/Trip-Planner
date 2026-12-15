"use client";

import { useEffect, useRef } from "react";
import type { Trip } from "@/lib/types";
import { CloseIcon } from "./icons";
import itinerary from "./itinerary/Itinerary.module.css";
import modal from "./trip/TripDetails.module.css";

interface Props {
  /** The trip waiting to be deleted; null keeps the dialog closed */
  trip: Trip | null;
  onCancel: () => void;
  onConfirm: (id: string) => void;
}

/** "Delete this trip?" — same modal and red button as removing an item from the itinerary */
export default function DeleteTripDialog({ trip, onCancel, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  // Keep the last trip around so the text doesn't blank out while the dialog closes
  const shown = useRef<Trip | null>(null);
  if (trip) shown.current = trip;
  const current = trip ?? shown.current;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (trip && !dialog.open) {
      dialog.showModal();
      document.body.style.overflow = "hidden";
    } else if (!trip && dialog.open) {
      dialog.close();
    }
  }, [trip]);

  useEffect(() => () => void (document.body.style.overflow = ""), []);

  const items = current ? current.plans.length + current.todos.length : 0;
  // Someone who joined a trip leaves it instead of deleting it for everyone
  const leaving = current?.role === "editor";
  const name = current && (current.name || current.destination);

  return (
    <dialog
      ref={ref}
      className={modal.modal}
      aria-labelledby="delete-trip-title"
      aria-describedby="delete-trip-desc"
      onClose={() => {
        document.body.style.overflow = "";
        onCancel();
      }}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <div className={modal.modalHead}>
        <button className={modal.modalClose} aria-label="Close" onClick={() => ref.current?.close()}>
          <CloseIcon />
        </button>
        <h2 id="delete-trip-title">{leaving ? "Leave trip?" : "Delete trip?"}</h2>
      </div>
      <div className={modal.modalBody}>
        {leaving ? (
          <p id="delete-trip-desc" className={modal.modalLead}>
            You&apos;ll stop seeing <strong style={{ color: "var(--ink)" }}>{name}</strong>. Everyone else on the trip keeps
            it, and you can rejoin with a new invite.
          </p>
        ) : (
          <p id="delete-trip-desc" className={modal.modalLead}>
            <strong style={{ color: "var(--ink)" }}>{name}</strong> will be deleted for everyone on it
            {items > 0 ? `, along with its ${items} planned ${items === 1 ? "item" : "items"}, budget and checklist` : ""}.
            This can&apos;t be undone.
          </p>
        )}
        <div className={itinerary.actions}>
          <button className={itinerary.cancelBtn} onClick={() => ref.current?.close()} autoFocus>
            Cancel
          </button>
          <button
            className={`${itinerary.removeBtn} ${itinerary.removeSoft} ${itinerary.saveWide}`}
            onClick={() => {
              if (!current) return;
              onConfirm(current.id);
              ref.current?.close();
            }}
          >
            {leaving ? "Leave trip" : "Delete trip"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
