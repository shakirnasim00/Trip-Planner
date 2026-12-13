"use client";

import { useState } from "react";
import { newId } from "@/lib/ids";
import { updateTrip } from "@/lib/tripStore";
import { PLAN_LABEL, type Todo, type Trip } from "@/lib/types";
import { CloseIcon, PlanIcon } from "../icons";
import styles from "./TripDetails.module.css";

interface Props {
  trip: Trip;
  /** Open an item in the add/edit overlay */
  onEdit: (todo: Todo) => void;
}

/** The trip page's view of Play it by Ear: everything not on the calendar yet. */
export default function Wishlist({ trip, onEdit }: Props) {
  const [text, setText] = useState("");
  const items = trip.todos;

  // Quick add: an unscheduled activity; tap it later to change the type, price or schedule it
  function add() {
    const clean = text.trim().replace(/\s+/g, " ");
    if (!clean) return;
    const item: Todo = { id: newId(), text: clean, done: false, kind: "activity", cost: null, booked: false, link: null };
    updateTrip(trip.id, { todos: [...items, item] });
    setText("");
  }

  return (
    <section className={`${styles.sideCard} ${styles.listCard}`} aria-labelledby="wishlist-heading">
      <h3 id="wishlist-heading">Wishlist</h3>
      <p className={styles.cardSub}>Ideas that aren&apos;t on the calendar yet.</p>
      {items.length === 0 ? (
        <p className={styles.wishEmpty}>
          Places, food and activities you&apos;d love to fit in. Tap one later to schedule it.
        </p>
      ) : (
        <ul className={styles.wishList}>
          {items.map((t) => (
            <li key={t.id} className={`${styles.wish} ${styles[t.kind]}`}>
              <button className={styles.wishBody} aria-label={`Edit ${t.text}`} onClick={() => onEdit(t)}>
                <span className={styles.lineIcon}>
                  <PlanIcon kind={t.kind} />
                </span>
                <span className={styles.lineText}>
                  <strong>{t.text}</strong>
                  <span>{PLAN_LABEL[t.kind]}</span>
                </span>
              </button>
              <button
                className={styles.del}
                aria-label={`Remove ${t.text}`}
                onClick={() => updateTrip(trip.id, { todos: items.filter((x) => x.id !== t.id) })}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.addRow}>
        <input
          value={text}
          maxLength={80}
          placeholder="Add an idea"
          aria-label="New wishlist idea"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <button className={styles.addBtn} disabled={!text.trim()} onClick={add}>
          Add
        </button>
      </div>
    </section>
  );
}
