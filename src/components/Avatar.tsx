import { AccountIcon } from "./icons";
import styles from "./Header.module.css";

/** A person's picture, else their first initial, else a generic silhouette. Fills its circle. */
export default function Avatar({ name, src }: { name: string; src: string | null }) {
  if (src) {
    // Google and Supabase Storage pictures; next/image's remote config isn't worth it for a small circle
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={styles.avatarImg} src={src} alt="" referrerPolicy="no-referrer" />;
  }
  if (name) return <span className={styles.initial}>{name.trim().charAt(0).toUpperCase()}</span>;
  return <AccountIcon />;
}
