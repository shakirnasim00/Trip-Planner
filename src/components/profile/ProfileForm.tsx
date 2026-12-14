"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { squareImage } from "@/lib/image";
import { announceProfileChange, useProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import Avatar from "../Avatar";
import { CameraIcon, ChevronLeft } from "../icons";
import styles from "./Profile.module.css";

type PendingPhoto = { kind: "new"; blob: Blob; preview: string } | { kind: "remove" } | null;

export default function ProfileForm() {
  const { user, name: savedName, avatar: savedAvatar, loading } = useProfile();
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState<PendingPhoto>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Fill the form once the profile has loaded
  useEffect(() => {
    if (!loading) setName(savedName);
  }, [loading, savedName]);

  // Free the preview image when it's replaced or the page closes
  useEffect(() => () => void (photo?.kind === "new" && URL.revokeObjectURL(photo.preview)), [photo]);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 3000);
    return () => clearTimeout(t);
  }, [saved]);

  const shownAvatar = photo?.kind === "new" ? photo.preview : photo?.kind === "remove" ? null : savedAvatar;
  const cleanName = name.trim().replace(/\s+/g, " ");
  const dirty = cleanName !== savedName || photo !== null;
  const provider = user?.app_metadata?.provider;

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file (JPEG, PNG or WebP).");
    setError("");
    try {
      const blob = await squareImage(file);
      setPhoto({ kind: "new", blob, preview: URL.createObjectURL(blob) });
    } catch {
      setError("That image couldn't be read. Try a different one.");
    }
  }

  async function save() {
    if (!user) return;
    if (!cleanName) return setError("Add your name so your travel mates know who you are.");
    setBusy(true);
    setError("");
    const supabase = createClient();
    const folder = user.id;
    let avatarUrl = savedAvatar;
    let keep: string | null = null;

    try {
      if (photo?.kind === "new") {
        // A new file name each time, so browsers don't keep showing the old picture
        const path = `${folder}/${Date.now()}.jpg`;
        const { error } = await supabase.storage.from("avatars").upload(path, photo.blob, { contentType: "image/jpeg" });
        if (error) throw error;
        avatarUrl = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
        keep = path.split("/")[1];
      } else if (photo?.kind === "remove") {
        avatarUrl = null;
      }

      const { error } = await supabase
        .from("profiles")
        .upsert({ id: user.id, email: user.email ?? null, display_name: cleanName, avatar_url: avatarUrl });
      if (error) throw error;

      // Tidy up pictures that are no longer used
      if (photo) {
        const { data: files } = await supabase.storage.from("avatars").list(folder);
        const stale = (files ?? []).filter((f) => f.name !== keep).map((f) => `${folder}/${f.name}`);
        if (stale.length) await supabase.storage.from("avatars").remove(stale);
      }

      setPhoto(null);
      setSaved(true);
      announceProfileChange();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(
        /bucket not found/i.test(message)
          ? "Photo storage isn't set up yet. Run supabase/migrations/0002_avatars.sql in Supabase, then try again."
          : `Couldn't save: ${message}`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <Link href="/" className={styles.crumb}>
        <ChevronLeft />
        Your trips
      </Link>
      <h1 className={styles.title}>Your profile</h1>
      <p className={styles.lead}>This is how you show up to the people you travel with.</p>

      <section className={styles.card} aria-busy={loading}>
        <div className={styles.photoRow}>
          <button
            className={styles.bigAvatar}
            onClick={() => fileRef.current?.click()}
            aria-label="Change profile picture"
            disabled={loading}
          >
            <Avatar name={loading ? "" : cleanName || savedName} src={shownAvatar} />
            <span className={styles.cameraBadge} aria-hidden>
              <CameraIcon />
            </span>
          </button>
          <div className={styles.photoActions}>
            <button className={styles.outlineBtn} onClick={() => fileRef.current?.click()} disabled={loading}>
              {shownAvatar ? "Change photo" : "Add a photo"}
            </button>
            {shownAvatar && (
              <button className={styles.textBtn} onClick={() => setPhoto({ kind: "remove" })}>
                Remove photo
              </button>
            )}
            {photo && (
              <button className={styles.textBtn} onClick={() => setPhoto(null)}>
                Undo
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              pickPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        <label className={styles.field}>
          <span>Name</span>
          <input
            value={name}
            maxLength={60}
            autoComplete="name"
            disabled={loading}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => e.key === "Enter" && dirty && !busy && save()}
          />
        </label>

        <div className={styles.field}>
          <span>Email</span>
          <p className={styles.readOnly}>
            {user?.email}
            {provider === "google" && <small>Signed in with Google</small>}
          </p>
        </div>

        <p className={styles.error} role="alert">
          {error}
        </p>

        <div className={styles.actions}>
          <span className={`${styles.saved} ${saved ? styles.savedShow : ""}`} role="status">
            {saved ? "Profile saved" : ""}
          </span>
          <button className={styles.saveBtn} onClick={save} disabled={!dirty || busy || loading}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </section>
    </main>
  );
}
