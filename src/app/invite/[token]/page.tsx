"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import Header from "@/components/Header";
import styles from "@/components/invite/Invite.module.css";
import skeleton from "@/components/Skeleton.module.css";
import TripCover from "@/components/TripCover";
import { longRange } from "@/lib/dates";
import { useProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import { acceptInvite, declineInvite, notify } from "@/lib/tripStore";
import { PARTY_LABEL, type Party } from "@/lib/types";

interface Preview {
  trip_id: string;
  title: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  party: Party;
  invited_by_name: string | null;
  invited_by_avatar: string | null;
  member_count: number;
  is_member: boolean;
  for_other_email: boolean;
  already_used: boolean;
}

type State = { kind: "loading" } | { kind: "invalid" } | { kind: "error" } | { kind: "ready"; preview: Preview };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The page an invite link opens: who invited you to what, with Join trip and Decline */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const me = useProfile();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState<"join" | "decline" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!UUID.test(token)) {
      setState({ kind: "invalid" });
      return;
    }
    let cancelled = false;
    createClient()
      .rpc("invite_preview", { invite_token: token })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setState({ kind: "error" });
        else if (!data?.length) setState({ kind: "invalid" });
        else setState({ kind: "ready", preview: data[0] as Preview });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function join() {
    if (state.kind !== "ready") return;
    setBusy("join");
    setError("");
    const result = await acceptInvite(token);
    if ("error" in result) {
      setBusy(null);
      setError(result.error);
      return;
    }
    notify(`You joined ${state.preview.title}.`);
    router.replace(`/trips/${result.tripId}`);
  }

  async function decline() {
    setBusy("decline");
    await declineInvite(token);
    notify("Invite declined.");
    router.replace("/");
  }

  async function switchAccount() {
    await createClient().auth.signOut();
    router.replace(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  }

  return (
    <>
      <Header />
      <main className={styles.page}>
        {state.kind === "loading" && (
          <div className={`${styles.big} ${skeleton.wrap}`} aria-busy="true" aria-label="Loading invite">
            <span className={`${skeleton.bone} ${styles.cover}`} style={{ borderRadius: 0 }} />
            <div className={styles.skel}>
              <span className={skeleton.bone} style={{ width: 180, height: 16 }} />
              <span className={skeleton.bone} style={{ width: 260, height: 28 }} />
              <span className={skeleton.bone} style={{ width: 200, height: 16 }} />
              <span className={`${skeleton.bone} ${skeleton.pill}`} style={{ height: 50, marginTop: 12 }} />
            </div>
          </div>
        )}

        {state.kind === "invalid" && (
          <Message title="This invite link isn't working">
            It may have been turned off or mistyped. Ask whoever sent it for a new one.
          </Message>
        )}

        {state.kind === "error" && (
          <Message title="Couldn't open this invite" retry>
            Check your connection and try again.
          </Message>
        )}

        {state.kind === "ready" &&
          (() => {
            const p = state.preview;
            if (p.is_member) {
              return (
                <Message title={`You're already on ${p.title}`} tripId={p.trip_id}>
                  Pick up where you left off.
                </Message>
              );
            }
            if (p.already_used) {
              return <Message title="This invite has already been used">Ask whoever sent it for a new one.</Message>;
            }
            if (p.for_other_email) {
              return (
                <div className={styles.message}>
                  <h1>This invite is for someone else</h1>
                  <p>
                    It was sent to a different email address{me.user?.email ? `, and you're signed in as ${me.user.email}` : ""}.
                    Sign in with the invited email to join.
                  </p>
                  <div className={styles.bigActions}>
                    <Link href="/" className={styles.decline}>
                      Go to your trips
                    </Link>
                    <button className={styles.join} onClick={switchAccount}>
                      Switch account
                    </button>
                  </div>
                </div>
              );
            }
            return (
              <article className={styles.big}>
                <div className={styles.cover}>
                  <TripCover trip={{ destination: p.destination, photo: null }} />
                </div>
                <div className={styles.bigBody}>
                  <p className={styles.from}>
                    <span className={styles.face}>
                      <Avatar name={p.invited_by_name ?? ""} src={p.invited_by_avatar} />
                    </span>
                    <span>
                      <strong>{p.invited_by_name || "Someone"}</strong> invited you to join
                    </span>
                  </p>
                  <h1 className={styles.bigTitle}>{p.title}</h1>
                  <p className={styles.meta}>
                    {p.start_date && p.end_date ? longRange(p.start_date, p.end_date) : "Dates not set"} ·{" "}
                    {PARTY_LABEL[p.party]} trip
                  </p>
                  <p className={styles.note}>
                    {p.member_count} {p.member_count === 1 ? "person is" : "people are"} planning this trip. Once you join, you can see and edit everything: the itinerary, budget,
                    wishlist and checklist.
                  </p>
                  <div className={styles.bigActions}>
                    <button className={styles.decline} onClick={decline} disabled={!!busy}>
                      {busy === "decline" ? "Declining…" : "Decline"}
                    </button>
                    <button className={styles.join} onClick={join} disabled={!!busy}>
                      {busy === "join" ? "Joining…" : "Join trip"}
                    </button>
                  </div>
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                </div>
              </article>
            );
          })()}
      </main>
    </>
  );
}

function Message({
  title,
  children,
  tripId,
  retry,
}: {
  title: string;
  children: React.ReactNode;
  tripId?: string;
  retry?: boolean;
}) {
  return (
    <div className={styles.message}>
      <h1>{title}</h1>
      <p>{children}</p>
      <div className={styles.bigActions}>
        {retry ? (
          <button className={styles.join} onClick={() => window.location.reload()}>
            Try again
          </button>
        ) : tripId ? (
          <Link href={`/trips/${tripId}`} className={styles.join}>
            Open trip
          </Link>
        ) : (
          <Link href="/" className={styles.join}>
            Go to your trips
          </Link>
        )}
      </div>
    </div>
  );
}
