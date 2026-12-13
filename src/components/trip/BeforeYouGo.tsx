"use client";

import { useState } from "react";
import { newId } from "@/lib/ids";
import { updateTrip } from "@/lib/tripStore";
import type { Trip } from "@/lib/types";
import { CheckIcon, CloseIcon } from "../icons";
import styles from "./TripDetails.module.css";

/** Prep checklist: packing, passports, insurance — things to sort out before leaving. */
export default function BeforeYouGo({ trip }: { trip: Trip }) {
  const [text, setText] = useState("");
  const items = trip.checklist;
  const who = trip.party === "solo" ? "you" : "your group";

  function add() {
    const clean = text.trim().replace(/\s+/g, " ");
    if (!clean) return;
    updateTrip(trip.id, { checklist: [...items, { id: newId(), text: clean, done: false }] });
    setText("");
  }

  return (
    <section className={`${styles.sideCard} ${styles.listCard}`} aria-labelledby="before-heading">
      <h3 id="before-heading">Before You Go</h3>
      <p className={styles.cardSub}>
        To-do list items for {who} before the trip to {trip.destination}.
      </p>
      <ul className={styles.checkList}>
        {items.map((item) => (
          <li key={item.id} className={`${styles.checkItem} ${item.done ? styles.done : ""}`}>
            <button
              className={styles.check}
              aria-pressed={item.done}
              aria-label={`Mark ${item.text} as ${item.done ? "not done" : "done"}`}
              onClick={() =>
                updateTrip(trip.id, {
                  checklist: items.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)),
                })
              }
            >
              <CheckIcon />
            </button>
            <span className={styles.checkText}>{item.text}</span>
            <button
              className={styles.del}
              aria-label={`Remove ${item.text}`}
              onClick={() => updateTrip(trip.id, { checklist: items.filter((x) => x.id !== item.id) })}
            >
              <CloseIcon />
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.addRow}>
        <input
          value={text}
          maxLength={120}
          placeholder="Add a to-do"
          aria-label="New to-do"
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
