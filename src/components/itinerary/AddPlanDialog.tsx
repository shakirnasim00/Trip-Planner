"use client";

import { useEffect, useRef, useState } from "react";
import { fmt, parseIso, toIso, toMinutes } from "@/lib/dates";
import { newId } from "@/lib/ids";
import { updateTrip } from "@/lib/tripStore";
import { type Plan, PLAN_LABEL, type PlanKind, type Todo, type Trip } from "@/lib/types";
import { CheckIcon, ChevronLeft, CloseIcon, ExternalLinkIcon, PlanIcon } from "../icons";
import modal from "../trip/TripDetails.module.css";
import styles from "./Itinerary.module.css";

interface Props {
  trip: Trip;
  /** Trip dates in order; empty when the trip has no dates yet */
  days: string[];
  open: boolean;
  /** The item being edited, or null to add a new one */
  editing: Editing | null;
  onClose: () => void;
  /** Called after saving: where the item newly landed, or null if it was edited where it already was */
  onSaved: (landed: "calendar" | "ear" | null) => void;
}

/** A calendar plan, or a "Not sure when" item (stored as a todo with a kind) */
export type Editing = { from: "plan"; plan: Plan } | { from: "todo"; todo: Todo };

type When = "day" | "time" | "unsure";

const KINDS: PlanKind[] = ["flight", "stay", "road", "event", "activity", "food"];
const HINT: Record<PlanKind, string> = {
  flight: "Flights & layovers",
  stay: "Hotels & rentals",
  road: "Drives & road trips",
  event: "Tickets & bookings",
  activity: "Plans & things to do",
  food: "Restaurants & cafés",
};
const PLACEHOLDER: Record<PlanKind, string> = {
  flight: "e.g. Flight to Paris",
  stay: "e.g. Hotel Le Marais",
  road: "e.g. Drive to Normandy",
  event: "e.g. Concert at the Olympia",
  activity: "e.g. Louvre Museum",
  food: "e.g. Dinner at Le Comptoir",
};

export default function AddPlanDialog({ trip, days, open, editing, onClose, onSaved }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<PlanKind | null>(null);
  const [back, setBack] = useState(false);
  const [title, setTitle] = useState("");
  const [cost, setCost] = useState("");
  const [booked, setBooked] = useState(false);
  const [link, setLink] = useState("");
  const [when, setWhen] = useState<When>("day");
  const [day, setDay] = useState("");
  // Multi-day ("Just a day" only): the last day, and which end the next day tap sets
  const [multi, setMulti] = useState(false);
  const [endDay, setEndDay] = useState("");
  const [picking, setPicking] = useState<"start" | "end">("start");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);

  const hasDays = days.length > 0;

  // Same native <dialog> pattern as InviteDialog: dimmed backdrop and focus trapping for free
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const today = toIso(new Date());
      const fallbackDay = days.includes(today) ? today : (days[0] ?? "");
      if (editing?.from === "plan") {
        const p = editing.plan;
        setKind(p.kind);
        setTitle(p.title);
        setCost(p.cost == null ? "" : String(p.cost));
        setBooked(p.booked);
        setLink(p.link ?? "");
        setDay(days.includes(p.day) ? p.day : fallbackDay);
        setMulti(!!p.endDay && days.includes(p.day) && days.includes(p.endDay));
        setEndDay(p.endDay && days.includes(p.endDay) ? p.endDay : "");
        setWhen(!hasDays ? "unsure" : p.start ? "time" : "day");
        setStart(p.start ?? "");
        setEnd(p.end ?? "");
      } else if (editing?.from === "todo") {
        const t = editing.todo;
        setKind(t.kind);
        setTitle(t.text);
        setCost(t.cost == null ? "" : String(t.cost));
        setBooked(t.booked);
        setLink(t.link ?? "");
        setDay(fallbackDay);
        setWhen("unsure");
      } else {
        setDay(fallbackDay);
        setWhen(hasDays ? "day" : "unsure");
      }
      dialog.showModal();
      document.body.style.overflow = "hidden";
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, days, hasDays, editing]);

  useEffect(() => () => void (document.body.style.overflow = ""), []);

  function handleClose() {
    document.body.style.overflow = "";
    setKind(null);
    setBack(false);
    setTitle("");
    setCost("");
    setBooked(false);
    setLink("");
    setStart("");
    setEnd("");
    setMulti(false);
    setEndDay("");
    setPicking("start");
    setError("");
    setConfirming(false);
    onClose();
  }

  function choose(k: PlanKind) {
    setBack(false);
    setKind(k);
  }

  function goBack() {
    setBack(true);
    setKind(null);
    setError("");
  }

  function save() {
    const name = title.trim().replace(/\s+/g, " ");
    if (!kind) return;
    if (!name) return setError(`Give your ${PLAN_LABEL[kind].toLowerCase()} a name.`);
    const price = parseCost(cost);
    if (price === undefined) return setError("Enter a cost between $0 and $1,000,000, or leave it blank.");
    const url = parseLink(link);
    if (url === undefined) return setError("Enter a web address, like booking.com/your-reservation, or leave it blank.");

    const id = editing ? (editing.from === "plan" ? editing.plan.id : editing.todo.id) : newId();
    const wasTodo = editing?.from === "todo";
    const wasPlan = editing?.from === "plan";

    // An edit can move an item between the calendar (plans) and Play it by Ear (todos),
    // so drop it from the list it leaves and keep its place in the list it stays in.
    if (when === "unsure") {
      const item: Todo = { id, text: name, done: wasTodo ? editing.todo.done : false, kind, cost: price, booked, link: url };
      updateTrip(trip.id, {
        plans: trip.plans.filter((p) => p.id !== id),
        todos: wasTodo ? trip.todos.map((t) => (t.id === id ? item : t)) : [...trip.todos, item],
      });
    } else {
      const multiDay = when === "day" && multi;
      if (multiDay && !endDay) return setError("Pick the last day too.");
      if (when === "time" && !start) return setError("Pick a start time.");
      if (when === "time" && end && toMinutes(end) <= toMinutes(start)) {
        return setError("The end time needs to be after the start time.");
      }
      const timed = when === "time";
      const plan: Plan = {
        id,
        kind,
        title: name,
        day,
        endDay: multiDay ? endDay : null,
        start: timed ? start : null,
        end: timed && end ? end : null,
        cost: price,
        booked,
        link: url,
      };
      updateTrip(trip.id, {
        plans: wasPlan ? trip.plans.map((p) => (p.id === id ? plan : p)) : [...trip.plans, plan],
        todos: trip.todos.filter((t) => t.id !== id),
      });
    }
    onSaved(when === "unsure" ? (wasTodo ? null : "ear") : wasPlan ? null : "calendar");
    ref.current?.close();
  }

  function remove() {
    if (!editing) return;
    const id = editing.from === "plan" ? editing.plan.id : editing.todo.id;
    updateTrip(trip.id, {
      plans: trip.plans.filter((p) => p.id !== id),
      todos: trip.todos.filter((t) => t.id !== id),
    });
    ref.current?.close();
  }

  return (
    <dialog
      ref={ref}
      className={`${modal.modal} ${styles.dialog}`}
      aria-labelledby="add-plan-title"
      onClose={handleClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <div className={modal.modalHead}>
        {kind ? (
          <button className={modal.modalClose} aria-label="Back" onClick={goBack}>
            <ChevronLeft />
          </button>
        ) : (
          <button className={modal.modalClose} aria-label="Close" onClick={() => ref.current?.close()}>
            <CloseIcon />
          </button>
        )}
        <h2 id="add-plan-title">
          {kind
            ? `${editing ? "Edit" : "Add"} ${PLAN_LABEL[kind].toLowerCase()}`
            : editing
              ? "Change type"
              : "Add to your trip"}
        </h2>
      </div>

      {!kind ? (
        <div key="what" className={`${modal.modalBody} ${styles.step} ${back ? styles.fromLeft : ""}`}>
          <h3 className={styles.question}>
            {editing ? "What kind of plan is this?" : "What do you want to add to your trip plan?"}
          </h3>
          <div className={styles.kinds}>
            {KINDS.map((k) => (
              <button key={k} className={`${styles.kindCard} ${styles[k]}`} onClick={() => choose(k)}>
                <span className={styles.kindIcon}>
                  <PlanIcon kind={k} />
                </span>
                <span className={styles.kindText}>
                  <strong>{PLAN_LABEL[k]}</strong>
                  <small>{HINT[k]}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div key="when" className={`${modal.modalBody} ${styles.step}`}>
          <div className={styles.nameRow}>
            <div>
              <label className={modal.fieldLabel} htmlFor="plan-title">
                Name
              </label>
              <input
                id="plan-title"
                className={styles.input}
                value={title}
                maxLength={80}
                autoFocus={!editing}
                autoComplete="off"
                placeholder={PLACEHOLDER[kind]}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError("");
                }}
                onKeyDown={(e) => e.key === "Enter" && save()}
              />
            </div>
            <div>
              <label className={modal.fieldLabel} htmlFor="plan-cost">
                Cost <em className={styles.optional}>(optional)</em>
              </label>
              <div className={`${modal.money} ${styles.cost}`}>
                <span>$</span>
                <input
                  id="plan-cost"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  value={cost}
                  onChange={(e) => {
                    setCost(e.target.value.replace(/\$/g, ""));
                    setError("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && save()}
                />
                <small>CAD</small>
              </div>
            </div>
          </div>

          <div className={styles.detailRow}>
            <div>
              <label className={modal.fieldLabel} htmlFor="plan-link">
                Link <em className={styles.optional}>(optional)</em>
              </label>
              <div className={styles.linkBox}>
                <input
                  id="plan-link"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  placeholder="Booking or info page"
                  value={link}
                  onChange={(e) => {
                    setLink(e.target.value);
                    setError("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && save()}
                />
                {parseLink(link) && (
                  <a href={parseLink(link)!} target="_blank" rel="noopener noreferrer" className={styles.openLink}>
                    Open
                    <ExternalLinkIcon />
                  </a>
                )}
              </div>
            </div>
            <div>
              <span className={modal.fieldLabel} id="plan-booked-label">
                Status
              </span>
              <button
                role="switch"
                aria-checked={booked}
                aria-labelledby="plan-booked-label"
                className={`${styles.bookedToggle} ${booked ? styles.isBooked : ""}`}
                onClick={() => setBooked(!booked)}
              >
                <span className={styles.knob}>{booked && <CheckIcon />}</span>
                {booked ? "Booked" : "Not booked yet"}
              </button>
            </div>
          </div>

          <h3 className={styles.question}>When?</h3>
          <div className={styles.segments} role="radiogroup" aria-label="When">
            {(
              [
                ["day", "Just a day"],
                ["time", "Date & time"],
                ["unsure", "Not sure when"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                role="radio"
                aria-checked={when === value}
                disabled={value !== "unsure" && !hasDays}
                onClick={() => {
                  setWhen(value);
                  setError("");
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {when === "unsure" ? (
            <p className={styles.hint}>
              {hasDays
                ? "We'll keep it in Play it by Ear on the itinerary and your Wishlist on the trip page, so you can schedule it later."
                : "Your trip doesn't have dates yet, so we'll keep it in Play it by Ear and your Wishlist for now."}
            </p>
          ) : (
            <div className={styles.whenFields} key={when}>
              {when === "day" && days.length > 1 && (
                <div className={styles.multiRow}>
                  <button
                    role="switch"
                    aria-checked={multi}
                    className={`${styles.bookedToggle} ${styles.multiToggle} ${multi ? styles.isMulti : ""}`}
                    onClick={() => {
                      setMulti(!multi);
                      setEndDay("");
                      setPicking("start");
                      setError("");
                    }}
                  >
                    <span className={styles.knob}>{multi && <CheckIcon />}</span>
                    Multiple days
                  </button>
                  {multi && (
                    <span className={styles.multiHint} aria-live="polite">
                      {endDay
                        ? `${shortDay(day)} – ${shortDay(endDay)} · ${days.indexOf(endDay) - days.indexOf(day) + 1} days`
                        : picking === "end"
                          ? "Now tap the last day"
                          : "Tap the first day, then the last"}
                    </span>
                  )}
                </div>
              )}
              <div
                className={styles.dayChips}
                role={multi && when === "day" ? "group" : "radiogroup"}
                aria-label={multi && when === "day" ? "Days" : "Day"}
              >
                {days.map((d, i) => {
                  const ranged = multi && when === "day";
                  const selected = d === day || (ranged && d === endDay);
                  const inside = ranged && !!endDay && d > day && d < endDay;
                  return (
                    <button
                      key={d}
                      role={ranged ? undefined : "radio"}
                      aria-checked={ranged ? undefined : selected}
                      aria-pressed={ranged ? selected || inside : undefined}
                      className={`${selected ? styles.chipOn : ""} ${inside ? styles.chipIn : ""}`}
                      onClick={() => {
                        setError("");
                        if (!ranged) return setDay(d);
                        if (picking === "end" && d > day) {
                          setEndDay(d);
                          setPicking("start");
                        } else {
                          setDay(d);
                          setEndDay("");
                          setPicking("end");
                        }
                      }}
                    >
                      <strong>Day {i + 1}</strong>
                      <span>{fmt(parseIso(d), { weekday: "short", month: "short", day: "numeric" })}</span>
                    </button>
                  );
                })}
              </div>
              {when === "time" && (
                <div className={styles.times}>
                  <label>
                    <span className={modal.fieldLabel}>Starts</span>
                    <input
                      type="time"
                      className={styles.input}
                      value={start}
                      onChange={(e) => {
                        setStart(e.target.value);
                        setError("");
                      }}
                    />
                  </label>
                  <label>
                    <span className={modal.fieldLabel}>
                      Ends <em className={styles.optional}>(optional)</em>
                    </span>
                    <input
                      type="time"
                      className={styles.input}
                      value={end}
                      onChange={(e) => {
                        setEnd(e.target.value);
                        setError("");
                      }}
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          <p className={modal.fieldError} role="alert">
            {error}
          </p>
          {confirming ? (
            <div className={styles.confirm} role="alertdialog" aria-labelledby="remove-confirm">
              <p id="remove-confirm" className={styles.confirmText}>
                Remove <strong>{title.trim() || "this item"}</strong> from your trip? This can't be undone.
              </p>
              <div className={styles.actions}>
                <button className={styles.cancelBtn} onClick={() => setConfirming(false)} autoFocus>
                  Keep it
                </button>
                <button className={`${styles.removeBtn} ${styles.saveWide}`} onClick={remove}>
                  Yes, remove
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.actions}>
              {editing && (
                <button className={styles.removeBtn} onClick={() => setConfirming(true)}>
                  Remove
                </button>
              )}
              <button className={`${modal.saveBtn} ${styles.saveWide}`} onClick={save}>
                {editing ? "Save changes" : when === "unsure" ? "Add to Play it by Ear" : "Add to itinerary"}
              </button>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}

const shortDay = (d: string) => fmt(parseIso(d), { month: "short", day: "numeric" });

/** "$1,250.50" → 1250.5; blank → null; anything invalid → undefined */
function parseCost(input: string): number | null | undefined {
  const raw = input.replace(/[$,\s]/g, "");
  if (raw === "") return null;
  if (!/^\d*\.?\d{0,2}$/.test(raw)) return undefined;
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount > 1_000_000) return undefined;
  return Math.round(amount * 100) / 100;
}

/** "booking.com/abc" → "https://booking.com/abc"; blank → null; anything that isn't a web address → undefined */
function parseLink(input: string): string | null | undefined {
  const raw = input.trim();
  if (raw === "") return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    if (!url.hostname.includes(".")) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}
