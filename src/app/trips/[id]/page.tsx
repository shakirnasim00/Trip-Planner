"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Header from "@/components/Header";
import { ChevronLeft, ItineraryIcon, PlusIcon } from "@/components/icons";
import AddPlanDialog, { type Editing } from "@/components/itinerary/AddPlanDialog";
import itinerary from "@/components/itinerary/Itinerary.module.css";
import TripCover from "@/components/TripCover";
import BeforeYouGo from "@/components/trip/BeforeYouGo";
import BudgetCard from "@/components/trip/BudgetCard";
import DatesDialog from "@/components/trip/DatesDialog";
import TripNotFound from "@/components/trip/TripNotFound";
import TripTitle from "@/components/trip/TripTitle";
import Wishlist from "@/components/trip/Wishlist";
import styles from "@/components/trip/TripDetails.module.css";
import WhosGoing from "@/components/trip/WhosGoing";
import { longRange, nightsBetween, tripDays } from "@/lib/dates";
import PlaylistCard from "@/components/trip/PlaylistCard";
import { TripSkeleton } from "@/components/Skeletons";
import { useHydrated, useTrip } from "@/lib/tripStore";
import { PARTY_LABEL } from "@/lib/types";

export default function TripDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const trip = useTrip(id);
  const hydrated = useHydrated();
  const [editingDates, setEditingDates] = useState(false);
  // null = closed; { editing: null } = adding a new item
  const [planDialog, setPlanDialog] = useState<{ editing: Editing | null } | null>(null);
  // After saving: where the new item went, for the confirmation toast
  const [toast, setToast] = useState<"calendar" | "ear" | null>(null);

  const start = trip?.start;
  const end = trip?.end;
  const days = useMemo(() => (start && end ? tripDays(start, end) : []), [start, end]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!hydrated) {
    return (
      <>
        <Header />
        <TripSkeleton />
      </>
    );
  }
  if (!trip) return <TripNotFound />;

  const hasDates = !!(trip.start && trip.end);
  const nights = hasDates ? nightsBetween(trip.start!, trip.end!) : 0;
  const meta = [`${PARTY_LABEL[trip.party]} trip`, nights ? `${nights} night${nights === 1 ? "" : "s"}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <Header />
      <main className={styles.details}>
        <Link href="/" className={styles.crumb}>
          <ChevronLeft />
          Your trips
        </Link>

        <div className={styles.top}>
          <TripTitle trip={trip} />
          <div className={styles.topActions}>
            <Link href={`/trips/${trip.id}/itinerary`} className={styles.outlineBtn}>
              <ItineraryIcon />
              See itinerary
            </Link>
            <button className={`${styles.outlineBtn} ${styles.solidBtn}`} onClick={() => setPlanDialog({ editing: null })}>
              <PlusIcon />
              Add activity
            </button>
          </div>
        </div>

        <div className={styles.photo}>
          <TripCover trip={trip} alt={`Cover photo for ${trip.destination}`} />
        </div>

        <div className={styles.layout}>
          <div className={styles.main}>
            <div className={styles.datesRow}>
              <h2 className={styles.dates}>{hasDates ? longRange(trip.start!, trip.end!) : "Dates not set"}</h2>
              <button className={styles.textBtn} onClick={() => setEditingDates(true)}>
                {hasDates ? "Change" : "Add dates"}
              </button>
            </div>
            <p className={styles.meta}>{meta}</p>
            <WhosGoing trip={trip} />
            <div className={`${styles.section} ${styles.lists}`}>
              <Wishlist trip={trip} onEdit={(todo) => setPlanDialog({ editing: { from: "todo", todo } })} />
              <BeforeYouGo trip={trip} />
            </div>
          </div>

          <aside className={styles.side}>
            <BudgetCard trip={trip} onEdit={(editing) => setPlanDialog({ editing })} />
            <PlaylistCard trip={trip} />
          </aside>
        </div>
      </main>

      <DatesDialog trip={trip} open={editingDates} onClose={() => setEditingDates(false)} />
      <AddPlanDialog
        trip={trip}
        days={days}
        open={planDialog !== null}
        editing={planDialog?.editing ?? null}
        onClose={() => setPlanDialog(null)}
        onSaved={setToast}
      />

      <div className={`${itinerary.toast} ${toast ? itinerary.toastIn : ""}`} role="status" aria-hidden={!toast}>
        {toast === "ear" ? "Added to your Wishlist" : "Added to your itinerary"}
        <Link
          href={`/trips/${trip.id}/itinerary${toast === "ear" ? "#play-it-by-ear" : ""}`}
          tabIndex={toast ? 0 : -1}
        >
          View
        </Link>
      </div>
    </>
  );
}
