"use client";

import { useRef, useState } from "react";
import TripCover from "../TripCover";
import { PencilIcon } from "../icons";
import { shrinkImage } from "@/lib/image";
import { notify, updateTrip } from "@/lib/tripStore";
import type { Trip } from "@/lib/types";
import styles from "./TripDetails.module.css";

/** The trip's cover, with a faint pencil in the corner to swap the photo */
export default function CoverPhoto({ trip }: { trip: Trip }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("That file isn't an image. Try a JPG, PNG or WebP.", "error");
      return;
    }
    setBusy(true);
    try {
      updateTrip(trip.id, { photo: await shrinkImage(file) });
    } catch {
      notify("This photo couldn't be opened. Try a JPG or PNG.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.photo}>
      <TripCover trip={trip} alt={`Cover photo for ${trip.destination}`} />
      <button
        type="button"
        className={`${styles.photoEdit} ${busy ? styles.photoBusy : ""}`}
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        aria-label="Change photo"
        title="Change photo"
      >
        <PencilIcon />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
