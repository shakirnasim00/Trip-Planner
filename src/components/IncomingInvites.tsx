"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { shortRange } from "@/lib/dates";
import { acceptInvite, declineInvite, notify, useIncomingInvites } from "@/lib/tripStore";
import { PARTY_LABEL, type IncomingInvite } from "@/lib/types";
import Avatar from "./Avatar";
import styles from "./invite/Invite.module.css";
import TripCover from "./TripCover";

/** "Alice invited you to Kyoto · Decline / Join trip" cards at the top of the home page */
export default function IncomingInvites({ empty }: { empty?: React.ReactNode }) {
  const invites = useIncomingInvites();
  if (!invites.length) return empty ?? null;
  return (
    <section className={styles.list} aria-label="Trip invites">
      {invites.map((i) => (
        <InviteCard key={i.token} invite={i} />
      ))}
    </section>
  );
}

function InviteCard({ invite }: { invite: IncomingInvite }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"join" | "decline" | null>(null);

  async function join() {
    setBusy("join");
    const result = await acceptInvite(invite.token);
    if ("error" in result) {
      setBusy(null);
      notify(result.error, "error");
      return;
    }
    notify(`You joined ${invite.title}.`);
    router.push(`/trips/${result.tripId}`);
  }

  async function decline() {
    setBusy("decline");
    if (await declineInvite(invite.token)) notify(`Declined the invite to ${invite.title}.`);
    else setBusy(null);
  }

  return (
    <article className={styles.card} aria-label={`Invite to ${invite.title}`}>
      <div className={styles.thumb}>
        <TripCover trip={{ destination: invite.destination, photo: null }} />
      </div>
      <div className={styles.text}>
        <p className={styles.from}>
          <span className={styles.face}>
            <Avatar name={invite.invitedByName ?? ""} src={invite.invitedByAvatar} />
          </span>
          <span>
            <strong>{invite.invitedByName || "Someone"}</strong> invited you
          </span>
        </p>
        <h2 className={styles.title}>{invite.title}</h2>
        <p className={styles.meta}>
          {invite.start && invite.end ? shortRange(invite.start, invite.end) : "Dates not set"} ·{" "}
          {PARTY_LABEL[invite.party]} trip
        </p>
      </div>
      <div className={styles.actions}>
        <button className={styles.decline} onClick={decline} disabled={!!busy}>
          {busy === "decline" ? "Declining…" : "Decline"}
        </button>
        <button className={styles.join} onClick={join} disabled={!!busy}>
          {busy === "join" ? "Joining…" : "Join trip"}
        </button>
      </div>
    </article>
  );
}
