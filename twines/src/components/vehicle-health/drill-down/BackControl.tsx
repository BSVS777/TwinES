"use client";

import { useEffect, useRef } from "react";
import styles from "../Vehicle3D.module.css";

/**
 * The visible way out of a focused system, a real button reachable with Tab. It takes keyboard focus
 * when it appears, because the hotspot the user activated is gone by then.
 */
export function BackControl({ onClick }: { onClick: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
  }, []);

  return (
    <button ref={button} type="button" className={styles.back} onClick={onClick}>
      Back to overview
    </button>
  );
}
