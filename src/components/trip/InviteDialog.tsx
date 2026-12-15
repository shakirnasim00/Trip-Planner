"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { newId } from "@/lib/ids";
import { useProfile } from "@/lib/profile";
import {
  inviteUrl,
  leaveTrip,
  notify,
  removeMember,
  turnOffShareLink,
  turnOnShareLink,
  updateTrip,
} from "@/lib/tripStore";
import { tripTitle, type Trip } from "@/lib/types";
import Avatar from "../Avatar";
import { AvatarSilhouette, CheckIcon, CloseIcon, LinkIcon } from "../icons";
import styles from "./TripDetails.module.css";

interface Props {
  trip: Trip;
  open: boolean;
  onClose: () => void;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function InviteDialog({ trip, open, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const me = useProfile();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  // Which "Copy" button was just used, to show "Copied"
  const [copied, setCopied] = useState<string | null>(null);
  // A member's id (or "leave") while their remove/leave confirmation is showing
  const [confirming, setConfirming] = useState<string | null>(null);

  const myId = me.user?.id;
  const isOwner = trip.role === "owner";

  // Sync the native <dialog> (which gives us the dimmed backdrop and focus trapping) with `open`
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      document.body.style.overflow = "hidden";
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => () => void (document.body.style.overflow = ""), []);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  function handleClose() {
    document.body.style.overflow = "";
    setEmail("");
    setError("");
    setConfirming(null);
    onClose();
  }

  async function copy(key: string, token: string) {
    const url = inviteUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(key);
    } catch {
      // Clipboard blocked: select the link so it can be copied by hand
      const input = ref.current?.querySelector<HTMLInputElement>("#share-link");
      input?.select();
    }
  }

  function copyShareLink() {
    const token = turnOnShareLink(trip.id);
    if (token) copy("share", token);
  }

  function invite() {
    const value = email.trim().toLowerCase();
    if (!EMAIL.test(value)) return setError("Enter a valid email, like name@example.com.");
    if (trip.invites.some((i) => i.email === value)) return setError("That person is already invited.");
    if (value === me.user?.email?.toLowerCase()) return setError("That's you! Invite someone else.");
    const added = { id: newId(), email: value, token: newId() };
    updateTrip(trip.id, { invites: [...trip.invites, added] });
    setEmail("");
    setError("");
    copy(added.id, added.token);
  }

  async function leave() {
    ref.current?.close();
    if (await leaveTrip(trip.id)) {
      router.push("/");
      notify(`You left ${tripTitle(trip)}.`);
    }
  }

  const others = trip.members.filter((m) => m.userId !== myId);

  return (
    <dialog
      ref={ref}
      className={`${styles.modal} ${styles.inviteModal}`}
      aria-labelledby="invite-title"
      onClose={handleClose}
      // Clicking the darkened backdrop closes the card
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <div className={styles.modalHead}>
        <button className={styles.modalClose} aria-label="Close" onClick={() => ref.current?.close()}>
          <CloseIcon />
        </button>
        <h2 id="invite-title">Invite people</h2>
      </div>
      <div className={styles.modalBody}>
        <p className={styles.modalLead}>Invite friends to plan {trip.destination} with you. Everyone who joins can edit the trip.</p>

        {/* Share link */}
        <h3 className={styles.inviteHeading}>Share a link</h3>
        {trip.shareLink ? (
          <>
            <div className={`${styles.addRow} ${styles.inviteForm}`}>
              <input
                id="share-link"
                readOnly
                aria-label="Invite link"
                value={inviteUrl(trip.shareLink.token)}
                onFocus={(e) => e.target.select()}
              />
              <button className={styles.saveBtn} onClick={copyShareLink}>
                {copied === "share" ? "Copied!" : "Copy link"}
              </button>
            </div>
            <p className={styles.inviteNote}>
              Anyone with this link can join.{" "}
              <button className={styles.inlineText} onClick={() => turnOffShareLink(trip.id)}>
                Turn off link
              </button>
            </p>
          </>
        ) : (
          <>
            <button className={styles.linkBtn} onClick={copyShareLink}>
              <LinkIcon />
              Copy invite link
            </button>
            <p className={styles.inviteNote}>Send it by text, WhatsApp, or however you like. Anyone with the link can join.</p>
          </>
        )}

        {/* Email */}
        <h3 className={styles.inviteHeading}>Invite by email</h3>
        <div className={`${styles.addRow} ${styles.inviteForm}`}>
          <input
            id="invite-input"
            type="email"
            autoComplete="off"
            aria-label="Email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => e.key === "Enter" && invite()}
          />
          <button className={styles.saveBtn} onClick={invite}>
            Invite
          </button>
        </div>
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
        <p className={styles.inviteNote}>
          The invite waits for them when they sign in with that email. We don&apos;t send emails yet, so we copy their
          link for you to send.
        </p>

        {/* People */}
        <h3 className={styles.inviteHeading}>On this trip</h3>
        <ul className={styles.inviteList}>
          <li className={styles.inviteRow}>
            <span className={`${styles.avatar} ${styles.person}`}>
              <Avatar name={me.name} src={me.avatar} />
            </span>
            <span className={styles.inviteEmail}>
              {me.name || "You"} <span className={styles.inviteStatus}>(you)</span>
            </span>
            {isOwner ? (
              <span className={styles.inviteStatus}>Created the trip</span>
            ) : confirming === "leave" ? (
              <span className={styles.confirmInline}>
                <button className={styles.inlineText} onClick={() => setConfirming(null)}>
                  Cancel
                </button>
                <button className={`${styles.inlineText} ${styles.dangerText}`} onClick={leave}>
                  Leave trip
                </button>
              </span>
            ) : (
              <button className={styles.inlineText} onClick={() => setConfirming("leave")}>
                Leave
              </button>
            )}
          </li>
          {others.map((m) => (
            <li key={m.userId} className={styles.inviteRow}>
              <span className={`${styles.avatar} ${styles.person}`}>
                <Avatar name={m.name} src={m.avatar} />
              </span>
              <span className={styles.inviteEmail}>{m.name || "Traveller"}</span>
              {confirming === m.userId ? (
                <span className={styles.confirmInline}>
                  <button className={styles.inlineText} onClick={() => setConfirming(null)}>
                    Cancel
                  </button>
                  <button
                    className={`${styles.inlineText} ${styles.dangerText}`}
                    onClick={() => {
                      removeMember(trip.id, m.userId);
                      setConfirming(null);
                    }}
                  >
                    Remove
                  </button>
                </span>
              ) : (
                <>
                  <span className={styles.inviteStatus}>{m.role === "owner" ? "Created the trip" : "Can edit"}</span>
                  {isOwner && m.role !== "owner" && (
                    <button
                      className={`${styles.del} ${styles.delVisible}`}
                      aria-label={`Remove ${m.name || "this person"} from the trip`}
                      onClick={() => setConfirming(m.userId)}
                    >
                      <CloseIcon />
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
          {trip.invites.map((i) => (
            <li key={i.id} className={styles.inviteRow}>
              <span className={`${styles.avatar} ${styles.pending}`}>
                <AvatarSilhouette />
              </span>
              <span className={styles.inviteEmail}>{i.email}</span>
              <button
                className={styles.inlineText}
                aria-label={`Copy invite link for ${i.email}`}
                onClick={() => copy(i.id, i.token)}
              >
                {copied === i.id ? (
                  <>
                    <CheckIcon /> Copied
                  </>
                ) : (
                  "Copy link"
                )}
              </button>
              <button
                className={`${styles.del} ${styles.delVisible}`}
                aria-label={`Cancel invite for ${i.email}`}
                onClick={() => updateTrip(trip.id, { invites: trip.invites.filter((x) => x.id !== i.id) })}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
