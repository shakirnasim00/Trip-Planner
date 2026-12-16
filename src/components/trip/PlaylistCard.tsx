"use client";

import { useState } from "react";
import { parsePlaylistLink, playlistEmbedUrl } from "@/lib/spotify";
import { updateTrip } from "@/lib/tripStore";
import type { Trip } from "@/lib/types";
import { ExternalLinkIcon, SpotifyLogo } from "../icons";
import styles from "./TripDetails.module.css";

/** The trip's Spotify playlist: paste a link, and everyone on the trip gets the player */
export default function PlaylistCard({ trip }: { trip: Trip }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  // After "Start a playlist": the name we copied, so the steps can mention it
  const [started, setStarted] = useState<string | null>(null);
  const showForm = !trip.playlist || editing;

  function save(input = value) {
    const link = parsePlaylistLink(input);
    if (!link) {
      setError("That doesn't look like a Spotify playlist link. In Spotify, tap Share → Copy link to playlist.");
      return;
    }
    updateTrip(trip.id, { playlist: link });
    setEditing(false);
    setValue("");
    setError("");
    setStarted(null);
  }

  /** Copy a ready-made playlist name; the link itself opens Spotify to create it there */
  function startPlaylist() {
    const name = `nextstop · ${trip.name || trip.destination}`;
    navigator.clipboard?.writeText(name).then(
      () => setStarted(name),
      () => setStarted(""),
    ) ?? setStarted("");
  }

  function cancel() {
    setEditing(false);
    setValue("");
    setError("");
  }

  return (
    <section className={`${styles.sideCard} ${styles.playlistCard}`} aria-labelledby="playlist-heading">
      <div className={styles.playlistHead}>
        <h3 id="playlist-heading">Playlist</h3>
        {!trip.playlist && <SpotifyLogo className={styles.spotifyLogo} />}
        {trip.playlist && !editing && (
          <div className={styles.playlistActions}>
            <a href={trip.playlist} target="_blank" rel="noopener noreferrer" className={styles.textBtn}>
              Open in Spotify
              <ExternalLinkIcon />
            </a>
            <button className={styles.textBtn} onClick={() => setEditing(true)}>
              Change
            </button>
          </div>
        )}
      </div>

      {trip.playlist && !editing && (
        <iframe
          key={trip.playlist}
          className={styles.player}
          title={`Spotify playlist for ${trip.name || trip.destination}`}
          src={playlistEmbedUrl(trip.playlist)}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
        />
      )}

      {showForm && (
        <>
          <p className={styles.cardSub}>
            {trip.playlist
              ? "Paste a different Spotify playlist link."
              : "Paste a Spotify playlist link so everyone on the trip can listen."}
          </p>
          <div className={`${styles.addRow} ${styles.playlistRow}`}>
            <input
              value={value}
              inputMode="url"
              autoComplete="off"
              placeholder="open.spotify.com/playlist/…"
              aria-label="Spotify playlist link"
              aria-invalid={!!error}
              onChange={(e) => {
                setValue(e.target.value);
                setError("");
              }}
              onPaste={(e) => {
                // A whole valid link pasted into an empty box saves straight away
                const text = e.clipboardData.getData("text");
                if (!value.trim() && parsePlaylistLink(text)) {
                  e.preventDefault();
                  save(text);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
                if (e.key === "Escape" && trip.playlist) cancel();
              }}
            />
            <button className={styles.addBtn} disabled={!value.trim()} onClick={() => save()}>
              {trip.playlist ? "Save" : "Add"}
            </button>
          </div>
          <p className={styles.fieldError} role="alert">
            {error}
          </p>
          {editing && (
            <div className={styles.formRow}>
              <button className={styles.textBtn} onClick={cancel}>
                Cancel
              </button>
              <button
                className={`${styles.textBtn} ${styles.dangerText}`}
                onClick={() => {
                  updateTrip(trip.id, { playlist: null });
                  cancel();
                }}
              >
                Remove playlist
              </button>
            </div>
          )}
          {!trip.playlist && (
            <>
              <div className={styles.playlistStart}>
                <span>No playlist yet?</span>
                <a
                  href="https://open.spotify.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.textBtn}
                  onClick={startPlaylist}
                >
                  Start one in Spotify
                  <ExternalLinkIcon />
                </a>
              </div>
              {started !== null && (
                <p className={styles.playlistSteps} role="status">
                  {started ? (
                    <>
                      Copied <strong>{started}</strong>. In Spotify, create a new playlist, paste that as its name, then
                      copy its link and paste it above.
                    </>
                  ) : (
                    <>In Spotify, create a new playlist, then copy its link and paste it above.</>
                  )}
                </p>
              )}
              <p className={styles.playlistTip}>
                Tip: make it a collaborative playlist in Spotify and everyone can add songs.
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}
