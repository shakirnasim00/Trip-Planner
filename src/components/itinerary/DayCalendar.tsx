"use client";

import { type CSSProperties, useLayoutEffect, useRef } from "react";
import { fmt, fmtTime, ordinal, parseIso, toIso, toMinutes } from "@/lib/dates";
import { updateTrip } from "@/lib/tripStore";
import type { Plan, Trip } from "@/lib/types";
import Capsule from "./Capsule";
import styles from "./Itinerary.module.css";

interface Props {
  trip: Trip;
  days: string[];
  onEdit: (plan: Plan) => void;
}

// Keep in sync with --hour and .capsule height in Itinerary.module.css
const HOUR = 64;
const CAPSULE = 56;
const GAP = 6;
const HOURS = Array.from({ length: 24 }, (_, h) => h);

/** "Day 1 · October 1st" headings floating over a soft track per day, with plans as capsules at their start time. */
export default function DayCalendar({ trip, days, onEdit }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const today = toIso(new Date());

  // Open scrolled to an hour before the earliest plan, or 8 AM
  useLayoutEffect(() => {
    const timed = trip.plans.filter((p) => p.start).map((p) => toMinutes(p.start!));
    const first = timed.length ? Math.max(0, Math.floor(Math.min(...timed) / 60) - 1) : 8;
    if (scroller.current) scroller.current.scrollTop = Math.min(first, 8) * HOUR - 12; // keep that hour's label visible
    // Only on first render — don't yank the view around while the user adds plans
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allDay = lanes(trip.plans.filter((p) => !p.start), days);

  function remove(plan: Plan) {
    updateTrip(trip.id, { plans: trip.plans.filter((p) => p.id !== plan.id) });
  }

  return (
    <div className={styles.scroller} ref={scroller} style={{ "--days": days.length } as CSSProperties}>
      <div className={styles.grid}>
        {/* Pinned header: day headings, then all-day plans as bars that stretch across the days they cover */}
        <div className={styles.head}>
          <div className={styles.corner} />
          {days.map((day, i) => {
            const date = parseIso(day);
            return (
              <div
                key={day}
                className={`${styles.dayHead} ${day === today ? styles.isToday : ""}`}
                style={{ gridColumn: i + 2 }}
              >
                <h3>
                  Day {i + 1} <span aria-hidden>·</span> {fmt(date, { month: "long" })} {ordinal(date.getDate())}
                </h3>
                <span className={styles.weekday}>{fmt(date, { weekday: "long" })}</span>
              </div>
            );
          })}
          {allDay.length > 0 && (
            <ul className={styles.allDay}>
              {allDay.map(({ plan, from, span, lane }) => (
                <li key={plan.id} style={{ gridColumn: `${from} / span ${span}`, gridRow: lane + 1 }}>
                  <Capsule
                    kind={plan.kind}
                    title={plan.title}
                    detail={span > 1 ? `${span} days · ${shortDay(days[from - 1])} – ${shortDay(days[from + span - 2])}` : undefined}
                    onEdit={() => onEdit(plan)}
                    onRemove={() => remove(plan)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={styles.gutter} aria-hidden>
          {HOURS.slice(1).map((h) => (
            <span key={h} style={{ top: h * HOUR }}>
              {fmtTime(`${h}:00`)}
            </span>
          ))}
        </div>
        {days.map((day) => (
          <div key={day} className={styles.track}>
            {stack(trip.plans.filter((p) => p.day === day && p.start)).map(({ plan, top }) => (
              <Capsule
                key={plan.id}
                kind={plan.kind}
                title={plan.title}
                detail={timeLabel(plan)}
                onEdit={() => onEdit(plan)}
                onRemove={() => remove(plan)}
                style={{ top }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const shortDay = (d: string) => fmt(parseIso(d), { month: "short", day: "numeric" });

/**
 * All-day plans as bars: which day column each starts in (1-based), how many days it covers
 * (cut to the trip's dates), and a row so overlapping bars sit under each other.
 */
function lanes(plans: Plan[], days: string[]) {
  const bars = plans
    .map((plan) => {
      const first = days.indexOf(plan.day);
      if (first < 0) return null;
      const last = plan.endDay ? days.findLastIndex((d) => d <= plan.endDay!) : first;
      return { plan, from: first + 1, span: Math.max(1, last - first + 1) };
    })
    .filter((b) => b !== null)
    .sort((a, b) => a.from - b.from || b.span - a.span);
  const ends: number[] = []; // the last column used in each row
  return bars.map((bar) => {
    let lane = ends.findIndex((end) => end < bar.from);
    if (lane < 0) lane = ends.length;
    ends[lane] = bar.from + bar.span - 1;
    return { ...bar, lane };
  });
}

function timeLabel(plan: Plan): string | undefined {
  if (!plan.start) return undefined;
  return plan.end ? `${fmtTime(plan.start)} – ${fmtTime(plan.end)}` : fmtTime(plan.start);
}

/** Place each capsule at its start time, nudging it down when it would sit on top of the one before. */
function stack(plans: Plan[]) {
  const sorted = [...plans].sort((a, b) => toMinutes(a.start!) - toMinutes(b.start!));
  let floor = 0;
  return sorted.map((plan) => {
    const top = Math.max((toMinutes(plan.start!) / 60) * HOUR, floor);
    floor = top + CAPSULE + GAP;
    return { plan, top };
  });
}
