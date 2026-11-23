import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import styles from "./layout.module.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.theme}>
        <ThemeToggle />
      </div>
      <div className={styles.card}>{children}</div>
    </main>
  );
}
