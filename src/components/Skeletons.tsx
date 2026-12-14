import type { CSSProperties } from "react";
import details from "./trip/TripDetails.module.css";
import styles from "./Skeleton.module.css";

/** One grey placeholder shape */
function Bone({ w, h, className = "", style }: { w?: number | string; h?: number | string; className?: string; style?: CSSProperties }) {
  return <span className={`${styles.bone} ${className}`} style={{ width: w, height: h, ...style }} aria-hidden />;
}

/** A trip card on the home page, while trips load */
export function TripCardSkeleton() {
  return <Bone className={styles.card} />;
}

/** The trip page, while the trip loads */
export function TripSkeleton() {
  return (
    <main className={`${details.details} ${styles.wrap}`} aria-busy="true" aria-label="Loading trip">
      <Bone w={90} h={16} style={{ margin: "4px 0 20px" }} />
      <div className={styles.top}>
        <Bone w="min(320px, 70%)" h={30} />
        <div className={styles.actions}>
          <Bone w={150} h={46} className={styles.pill} />
          <Bone w={150} h={46} className={styles.pill} />
        </div>
      </div>
      <Bone className={styles.photo} />
      <div className={details.layout}>
        <div className={details.main}>
          <Bone w={260} h={26} style={{ marginBottom: 10 }} />
          <Bone w={140} h={18} />
          <div className={details.section}>
            <Bone w={140} h={24} style={{ marginBottom: 18 }} />
            <div className={styles.row}>
              <Bone w={44} h={44} className={styles.pill} />
              <Bone w={120} h={16} />
            </div>
          </div>
          <div className={`${details.section} ${styles.lists}`}>
            {[0, 1].map((i) => (
              <div key={i} className={styles.box}>
                <Bone w={120} h={22} />
                <Bone w="80%" h={14} />
                <Bone w="100%" h={40} style={{ marginTop: 12 }} />
              </div>
            ))}
          </div>
        </div>
        <aside className={details.side}>
          <div className={styles.box}>
            <Bone w={150} h={26} />
            <Bone w="70%" h={14} />
            <Bone w="100%" h={1} style={{ margin: "12px 0" }} />
            <Bone w={110} h={14} />
            <Bone w={90} h={30} />
          </div>
        </aside>
      </div>
    </main>
  );
}

/** The itinerary page, while the trip loads */
export function ItinerarySkeleton({ className = "" }: { className?: string }) {
  return (
    <main className={`${details.details} ${className} ${styles.wrap}`} aria-busy="true" aria-label="Loading itinerary">
      <Bone w={120} h={16} style={{ margin: "4px 0 20px" }} />
      <div className={styles.top}>
        <div style={{ display: "grid", gap: 10 }}>
          <Bone w={280} h={30} />
          <Bone w={220} h={16} />
        </div>
        <Bone w={160} h={46} className={styles.pill} />
      </div>
      <div className={styles.days}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={styles.day}>
            <Bone w={150} h={20} />
            <Bone w={70} h={14} style={{ marginBottom: 8 }} />
            {i === 0 && <Bone w="100%" h={48} className={styles.pill} />}
            <Bone w="100%" h={420} style={{ borderRadius: 12 }} />
          </div>
        ))}
      </div>
    </main>
  );
}
