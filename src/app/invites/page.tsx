"use client";

import Link from "next/link";
import Header from "@/components/Header";
import IncomingInvites from "@/components/IncomingInvites";
import styles from "@/components/invite/Invite.module.css";
import skeleton from "@/components/Skeleton.module.css";
import { useHydrated } from "@/lib/tripStore";

/** Every trip invite waiting for you, from the account menu */
export default function InvitesPage() {
  const hydrated = useHydrated();
  return (
    <>
      <Header />
      <main className={styles.invitesPage}>
        <h1 className={styles.pageTitle}>Invites</h1>
        <p className={styles.pageLead}>Trips people have invited you to. Join to start planning together.</p>
        {hydrated ? (
          <IncomingInvites
            empty={
              <div className={styles.empty}>
                <h2>No invites right now</h2>
                <p>When someone invites you to a trip, it shows up here and on your home page.</p>
                <Link href="/" className={styles.decline}>
                  Go to your trips
                </Link>
              </div>
            }
          />
        ) : (
          <div className={`${styles.list} ${skeleton.wrap}`} aria-busy="true" aria-label="Loading invites">
            <span className={skeleton.bone} style={{ height: 100, borderRadius: 16 }} />
          </div>
        )}
      </main>
    </>
  );
}
