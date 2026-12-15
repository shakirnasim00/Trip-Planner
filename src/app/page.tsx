"use client";

import { useEffect, useMemo, useState } from "react";
import DeleteTripDialog from "@/components/DeleteTripDialog";
import IncomingInvites from "@/components/IncomingInvites";
import Header from "@/components/Header";
import TripCard, { NewTripButton } from "@/components/TripCard";
import { TripCardSkeleton } from "@/components/Skeletons";
import TripRow from "@/components/TripRow";
import { sortTripsByDate } from "@/lib/dates";
import { clearLastCreatedId, getLastCreatedId, leaveTrip, removeTrip, useHydrated, useTrips } from "@/lib/tripStore";
import type { Trip } from "@/lib/types";
import styles from "./home.module.css";

export default function HomePage() {
  const trips = useTrips();
  const hydrated = useHydrated();
  const newId = getLastCreatedId();
  const [deleting, setDeleting] = useState<Trip | null>(null);
  const sorted = useMemo(() => sortTripsByDate(trips), [trips]);

  // Let the new card animate in once, then forget it
  useEffect(() => {
    const t = window.setTimeout(clearLastCreatedId, 1200);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <>
      <Header />
      <main className={styles.home}>
        <IncomingInvites />
        <h1 className={styles.heading}>Your trips</h1>
        <TripRow label="Your trips">
          <NewTripButton />
          {hydrated
            ? sorted.map((trip) => (
                <TripCard key={trip.id} trip={trip} isNew={trip.id === newId} onRemove={() => setDeleting(trip)} />
              ))
            : [0, 1].map((i) => <TripCardSkeleton key={i} />)}
        </TripRow>
      </main>
      <DeleteTripDialog
        trip={deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={(id) => (deleting?.role === "editor" ? leaveTrip(id) : removeTrip(id))}
      />
    </>
  );
}
