"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Header from "@/components/Header";
import { CalendarIcon, ChevronLeft, PlusIcon } from "@/components/icons";
import AddPlanDialog, { type Editing } from "@/components/itinerary/AddPlanDialog";
import DayCalendar from "@/components/itinerary/DayCalendar";
import PlayItByEar from "@/components/itinerary/PlayItByEar";
import styles from "@/components/itinerary/Itinerary.module.css";
import DatesDialog from "@/components/trip/DatesDialog";
import details from "@/components/trip/TripDetails.module.css";
import TripNotFound from "@/components/trip/TripNotFound";
import { longRange, tripDays } from "@/lib/dates";
import { ItinerarySkeleton } from "@/components/Skeletons";
import { useHydrated, useTrip } from "@/lib/tripStore";
import { tripTitle } from "@/lib/types";

export default function ItineraryPage() {
  const { id } = useParams<{ id: string }>();
  const trip = useTrip(id);
  const hydrated = useHydrated();
  // null = closed; { editing: null } = adding a new item
  const [planDialog, setPlanDialog] = useState<{ editing: Editing | null } | null>(null);
  const [editingDates, setEditingDates] = useState(false);
  const [toast, setToast] = useState(false);

  const start = trip?.start;
  const end = trip?.end;
  const days = useMemo(() => (start && end ? tripDays(start, end) : []), [start, end]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!hydrated) {
    return (
      <>
        <Header />
        <ItinerarySkeleton className={styles.page} />
      </>
    );
  }
  if (!trip) return <TripNotFound />;

  return (
    <>
      <Header />
      <main className={`${details.details} ${styles.page}`}>
        <Link href={`/trips/${trip.id}`} className={details.crumb}>
          <ChevronLeft />
          {tripTitle(trip)}
        </Link>

        <div className={styles.top}>
          <div>
            <h1 className={details.title}>Itinerary for {trip.destination}</h1>
            <p className={styles.sub}>
              {days.length
                ? `${longRange(days[0], days[days.length - 1])} · ${days.length} day${days.length === 1 ? "" : "s"}`
                : "Dates not set"}
              <button className={`${details.textBtn} ${styles.subBtn}`} onClick={() => setEditingDates(true)}>
                {days.length ? "Change dates" : "Add dates"}
              </button>
            </p>
          </div>
          <button className={styles.addBtn} onClick={() => setPlanDialog({ editing: null })}>
            <PlusIcon />
            Add activity
          </button>
        </div>

        {days.length ? (
          <DayCalendar trip={trip} days={days} onEdit={(plan) => setPlanDialog({ editing: { from: "plan", plan } })} />
        ) : (
          <div className={styles.empty}>
            <CalendarIcon />
            <h2>Your days will show up here</h2>
            <p>This trip doesn&apos;t have dates yet. Anything you add for now goes under Play it by Ear, below.</p>
            <button className={details.outlineBtn} onClick={() => setEditingDates(true)}>
              Add dates
            </button>
          </div>
        )}

        <PlayItByEar trip={trip} onEdit={(todo) => setPlanDialog({ editing: { from: "todo", todo } })} />
      </main>

      <AddPlanDialog
        trip={trip}
        days={days}
        open={planDialog !== null}
        editing={planDialog?.editing ?? null}
        onClose={() => setPlanDialog(null)}
        onSaved={(landed) => setToast(landed === "ear")}
      />
      <DatesDialog trip={trip} open={editingDates} onClose={() => setEditingDates(false)} />

      <div className={`${styles.toast} ${toast ? styles.toastIn : ""}`} role="status" aria-hidden={!toast}>
        Added to Play it by Ear
        <a href="#play-it-by-ear" tabIndex={toast ? 0 : -1}>
          View
        </a>
      </div>
    </>
  );
}
