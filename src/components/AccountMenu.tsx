"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import Avatar from "./Avatar";
import styles from "./Header.module.css";

/** The round account button in the header: who's signed in, Your profile, and Sign out */
export default function AccountMenu() {
  const router = useRouter();
  const { user, name, avatar } = useProfile();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login?notice=signedout");
    router.refresh();
  }

  return (
    <div className={styles.account} ref={ref}>
      <button
        className={styles.avatar}
        aria-label={user ? `Account: ${name}` : "Account"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Avatar name={user ? name : ""} src={avatar} />
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          {user ? (
            <>
              <div className={styles.who}>
                <strong>{name}</strong>
                <span>{user.email}</span>
              </div>
              <Link href="/profile" className={styles.menuItem} role="menuitem" onClick={() => setOpen(false)}>
                Your profile
              </Link>
              <button className={styles.menuItem} role="menuitem" onClick={signOut}>
                Sign out
              </button>
            </>
          ) : (
            <button
              className={styles.menuItem}
              role="menuitem"
              onClick={() => router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`)}
            >
              Sign in
            </button>
          )}
        </div>
      )}
    </div>
  );
}
