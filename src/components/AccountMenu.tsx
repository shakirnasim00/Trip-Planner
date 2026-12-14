"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { AccountIcon } from "./icons";
import styles from "./Header.module.css";

/** The round account button in the header: who's signed in, and Sign out */
export default function AccountMenu() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const auth = createClient().auth;
    auth.getUser().then(({ data }) => setUser(data.user));
    const { data } = auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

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

  const meta = user?.user_metadata ?? {};
  const name: string = meta.full_name || meta.name || user?.email?.split("@")[0] || "";
  const avatar: string | undefined = meta.avatar_url || meta.picture;

  return (
    <div className={styles.account} ref={ref}>
      <button
        className={styles.avatar}
        aria-label={user ? `Account: ${name}` : "Account"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {avatar ? (
          // Google profile pictures; not worth next/image's remote config for a 42px circle
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" referrerPolicy="no-referrer" />
        ) : name ? (
          <span className={styles.initial}>{name.charAt(0).toUpperCase()}</span>
        ) : (
          <AccountIcon />
        )}
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          {user ? (
            <>
              <div className={styles.who}>
                <strong>{name}</strong>
                <span>{user.email}</span>
              </div>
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
