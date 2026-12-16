"use client";

import { fmt, fmtTime, parseIso } from "@/lib/dates";
import { formatCad } from "@/lib/money";
import { updateTrip } from "@/lib/tripStore";
import type { PlanKind, Trip } from "@/lib/types";
import type { Editing } from "../itinerary/AddPlanDialog";
import { PlanIcon } from "../icons";
import styles from "./TripDetails.module.css";

interface Line {
  id: string;
  kind: PlanKind;
  title: string;
  /** Where it sits: "Tue, Jan 12 · 9:30 AM" or "Wishlist" */
  when: string;
  cost: number | null;
  booked: boolean;
  /** The item itself, for opening it in the edit overlay */
  source: Editing;
}

/** Budget minus every itinerary item's cost, with each item's price and booked status. */
export default function BudgetBreakdown({ trip, onEdit }: { trip: Trip; onEdit: (item: Editing) => void }) {
  const lines = itineraryLines(trip);
  const priced = lines.filter((l) => l.cost != null);
  const unpriced = lines.length - priced.length;
  if (!lines.length) {
    return <p className={styles.breakdownEmpty}>Items you add to your itinerary will be counted here.</p>;
  }

  const booked = sum(priced.filter((l) => l.booked));
  const notBooked = sum(priced.filter((l) => !l.booked));
  const planned = booked + notBooked;
  const budget = trip.budget;
  const remaining = budget != null ? budget - planned : null;
  // Bar is scaled to the budget, or to the total when spending runs over it
  const scale = Math.max(budget ?? 0, planned) || 1;

  function toggle(line: Line) {
    const booked = !line.booked;
    if (trip.plans.some((p) => p.id === line.id)) {
      updateTrip(trip.id, { plans: trip.plans.map((p) => (p.id === line.id ? { ...p, booked } : p)) });
    } else {
      updateTrip(trip.id, { todos: trip.todos.map((t) => (t.id === line.id ? { ...t, booked } : t)) });
    }
  }

  return (
    <div className={styles.breakdown}>
      <div className={styles.remaining} aria-live="polite">
        {remaining == null ? (
          <>
            <span>Planned so far</span>
            <strong>{formatCad(planned)}</strong>
          </>
        ) : remaining >= 0 ? (
          <>
            <span>Left to plan with</span>
            <strong>{formatCad(remaining)}</strong>
          </>
        ) : (
          <>
            <span>Over budget by</span>
            <strong className={styles.over}>{formatCad(-remaining)}</strong>
          </>
        )}
      </div>

      <div className={styles.bar} aria-hidden>
        <span className={styles.barBooked} style={{ width: `${(booked / scale) * 100}%` }} />
        <span className={styles.barPlanned} style={{ width: `${(notBooked / scale) * 100}%` }} />
      </div>
      <dl className={styles.totals}>
        <div>
          <dt>
            <i className={styles.dotBooked} /> Booked
          </dt>
          <dd>{formatCad(booked)}</dd>
        </div>
        <div>
          <dt>
            <i className={styles.dotPlanned} /> Not booked
          </dt>
          <dd>{formatCad(notBooked)}</dd>
        </div>
      </dl>

      <ul className={styles.lineList}>
        {priced.map((l) => (
          <li key={l.id} className={`${styles.line} ${styles[l.kind]}`}>
            <button className={styles.lineBody} aria-label={`Edit ${l.title}`} onClick={() => onEdit(l.source)}>
              <span className={styles.lineIcon}>
                <PlanIcon kind={l.kind} />
              </span>
              <span className={styles.lineText}>
                <strong>{l.title}</strong>
                <span>{l.when}</span>
              </span>
            </button>
            <button
              className={`${styles.statusChip} ${l.booked ? styles.isBooked : ""}`}
              aria-pressed={l.booked}
              aria-label={`${l.title}, ${formatCad(l.cost!)}, ${l.booked ? "booked" : "not booked"}. Mark as ${l.booked ? "not booked" : "booked"}`}
              onClick={() => toggle(l)}
            >
              <em>{l.booked ? "Booked" : "Not booked"}</em>
              {formatCad(l.cost!)}
            </button>
          </li>
        ))}
      </ul>
      {unpriced > 0 && (
        <p className={styles.unpriced}>
          + {unpriced} item{unpriced === 1 ? "" : "s"} without a price yet
        </p>
      )}
      {priced.length > 0 && (
        <p className={styles.chipHint}>Tap an item to edit it, or its price to mark it booked.</p>
      )}
    </div>
  );
}

function sum(lines: Line[]) {
  return lines.reduce((total, l) => total + l.cost!, 0);
}

/** Calendar plans in day/time order, then unscheduled (Wishlist) items */
function itineraryLines(trip: Trip): Line[] {
  const plans = [...trip.plans]
    .sort((a, b) => (a.day + (a.start ?? "")).localeCompare(b.day + (b.start ?? "")))
    .map((p) => ({
      id: p.id,
      kind: p.kind,
      title: p.title,
      when: [
        fmt(parseIso(p.day), { weekday: "short", month: "short", day: "numeric" }) +
          (p.endDay ? ` – ${fmt(parseIso(p.endDay), { weekday: "short", month: "short", day: "numeric" })}` : ""),
        p.start && fmtTime(p.start),
      ]
        .filter(Boolean)
        .join(" · "),
      cost: p.cost,
      booked: p.booked,
      source: { from: "plan" as const, plan: p },
    }));
  const unscheduled = trip.todos.map((t) => ({
    id: t.id,
    kind: t.kind,
    title: t.text,
    when: "Wishlist",
    cost: t.cost,
    booked: t.booked,
    source: { from: "todo" as const, todo: t },
  }));
  return [...plans, ...unscheduled];
}
