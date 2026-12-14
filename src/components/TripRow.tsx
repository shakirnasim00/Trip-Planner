"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "./icons";
import styles from "./TripRow.module.css";

/**
 * One row of cards that scrolls sideways instead of wrapping. On devices with a mouse, ‹ › buttons
 * appear on whichever side has more to see; on touch screens the row is swiped.
 */
export default function TripRow({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [canBack, setCanBack] = useState(false);
  const [canForward, setCanForward] = useState(false);

  const update = useCallback(() => {
    const row = ref.current;
    if (!row) return;
    setCanBack(row.scrollLeft > 4);
    setCanForward(row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    update();
    const resize = new ResizeObserver(update);
    resize.observe(row);
    for (const child of Array.from(row.children)) resize.observe(child);
    return () => resize.disconnect();
  }, [update, children]);

  function scroll(direction: 1 | -1) {
    const row = ref.current;
    if (!row) return;
    // Move by the cards that fit, keeping one partly in view for context
    const card = row.children[1] as HTMLElement | undefined;
    const step = card ? card.offsetWidth + 32 : row.clientWidth * 0.8;
    const visible = Math.max(1, Math.floor(row.clientWidth / step));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: direction * step * visible, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <div className={styles.wrap}>
      <div ref={ref} className={styles.row} role="region" aria-label={label} tabIndex={0} onScroll={update}>
        {children}
      </div>
      <button
        className={`${styles.arrow} ${styles.back}`}
        aria-label="Previous trips"
        tabIndex={canBack ? 0 : -1}
        aria-hidden={!canBack}
        data-show={canBack || undefined}
        onClick={() => scroll(-1)}
      >
        <ChevronLeft />
      </button>
      <button
        className={`${styles.arrow} ${styles.forward}`}
        aria-label="More trips"
        tabIndex={canForward ? 0 : -1}
        aria-hidden={!canForward}
        data-show={canForward || undefined}
        onClick={() => scroll(1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
}
