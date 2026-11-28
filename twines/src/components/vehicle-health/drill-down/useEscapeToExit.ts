"use client";

import { useEffect, useRef } from "react";

/** A field the user types in: Escape there belongs to the field, not to the model. */
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.getAttribute("contenteditable") === "true" || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * Calls `onExit` when Escape is pressed, but only while `active` (a system is being entered or is
 * focused), so Escape in the overview does nothing, and never from an editable field.
 */
export function useEscapeToExit(active: boolean, onExit: () => void): void {
  const exit = useRef(onExit);
  useEffect(() => {
    exit.current = onExit;
  }, [onExit]);

  useEffect(() => {
    if (!active) return;
    const listener = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || isEditable(event.target)) return;
      exit.current();
    };
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [active]);
}
