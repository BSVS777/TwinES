"use client";

import type { ThemePreference } from "./theme/scene-tokens";
import { writePreference } from "./theme/theme-store";
import { useThemePreference } from "./theme/useThemePreference";
import styles from "./ThemeToggle.module.css";

const OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/**
 * The theme control: system, light or dark, as native radio buttons styled as a segmented control.
 * Native radios give the accessible name, the checked state and arrow-key operation (focus stays
 * on the group) without any key handling here. Choosing system removes the stored override.
 */
export function ThemeToggle() {
  const preference = useThemePreference();

  return (
    <fieldset className={styles.group}>
      <legend className={styles.visuallyHidden}>Theme</legend>
      {OPTIONS.map(({ value, label }) => (
        <label key={value} className={styles.option}>
          <input
            type="radio"
            name="theme"
            value={value}
            className={styles.input}
            checked={preference === value}
            onChange={() => writePreference(value)}
          />
          <span className={styles.text}>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
