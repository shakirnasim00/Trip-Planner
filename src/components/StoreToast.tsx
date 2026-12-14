"use client";

import { useEffect } from "react";
import { useStoreMessage } from "@/lib/tripStore";
import { CloseIcon } from "./icons";
import styles from "./Header.module.css";

/** Shows save errors and notices from the trip store, at the bottom of the screen */
export default function StoreToast() {
  const [message, dismiss] = useStoreMessage();

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(dismiss, message.kind === "error" ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [message, dismiss]);

  if (!message) return null;
  return (
    <div className={`${styles.toast} ${message.kind === "error" ? styles.toastError : ""}`} role={message.kind === "error" ? "alert" : "status"}>
      <span>{message.text}</span>
      <button className={styles.toastClose} aria-label="Dismiss" onClick={dismiss}>
        <CloseIcon />
      </button>
    </div>
  );
}
