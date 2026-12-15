"use client";

import { useState } from "react";
import { useProfile } from "@/lib/profile";
import type { Trip } from "@/lib/types";
import Avatar from "../Avatar";
import { AvatarSilhouette, PlusIcon } from "../icons";
import InviteDialog from "./InviteDialog";
import styles from "./TripDetails.module.css";

const MAX_AVATARS = 4;

interface Person {
  id: string;
  label: string;
  name: string;
  avatar: string | null;
  pending: boolean;
}

export default function WhosGoing({ trip }: { trip: Trip }) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const me = useProfile();
  const myId = me.user?.id;

  // You first (your own profile, so a new picture shows at once), then the others in the order they joined
  const others = trip.members.filter((m) => m.userId !== myId);
  const people: Person[] = [
    { id: "you", label: "You", name: me.name, avatar: me.avatar, pending: false },
    ...others.map((m) => ({ id: m.userId, label: m.name || "Traveller", name: m.name, avatar: m.avatar, pending: false })),
    ...trip.invites.map((i) => ({ id: i.id, label: `${i.email} (invited)`, name: "", avatar: null, pending: true })),
  ];
  const shown = people.slice(0, MAX_AVATARS);
  const extra = people.length - shown.length;
  const summary = summarize(others.map((m) => m.name || "a traveller"), trip.invites.length);

  return (
    <section className={styles.section} aria-labelledby="who-heading">
      <h3 id="who-heading">Who&apos;s going</h3>
      <div className={styles.peopleRow}>
        <div className={styles.avatars} role="img" aria-label={summary}>
          {shown.map((p) => (
            <span key={p.id} className={`${styles.avatar} ${p.pending ? styles.pending : styles.person}`} title={p.label}>
              {p.pending ? <AvatarSilhouette /> : <Avatar name={p.name} src={p.avatar} />}
            </span>
          ))}
          {extra > 0 && <span className={`${styles.avatar} ${styles.more}`}>+{extra}</span>}
        </div>
        <span className={styles.peopleText}>{summary}</span>
        <button className={styles.inviteBtn} aria-haspopup="dialog" onClick={() => setInviteOpen(true)}>
          <PlusIcon />
          Invite
        </button>
      </div>
      <InviteDialog trip={trip} open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </section>
  );
}

/** "Just you so far", "You and Sam", "You, Sam and Ana · 1 invited", "You and 3 others" */
function summarize(names: string[], invited: number): string {
  const first = (n: string) => n.trim().split(/\s+/)[0];
  let who: string;
  if (!names.length) who = invited ? "You" : "Just you so far";
  else if (names.length === 1) who = `You and ${first(names[0])}`;
  else if (names.length === 2) who = `You, ${first(names[0])} and ${first(names[1])}`;
  else who = `You and ${names.length} others`;
  return invited ? `${who} · ${invited} invited` : who;
}
