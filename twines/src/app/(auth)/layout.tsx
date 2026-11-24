import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import styles from "./layout.module.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.theme}>
        <ThemeToggle />
      </div>
      <div className={styles.panel}>
        {/* No text on these pages names the product, so the logo carries the name. */}
        <Logo title="TwinES" className={styles.logo} />
        <div className={styles.card}>{children}</div>
      </div>
    </main>
  );
}
