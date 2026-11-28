import { describe, expect, it } from "vitest";
import {
  IDLE,
  activeSystemId,
  autoRotateEnabled,
  focusReducer,
  shellOpacityTarget,
  showsSystemHotspots,
  type FocusEvent,
  type FocusState,
} from "@/components/vehicle-health/drill-down/focus-machine";
import { GHOST_OPACITY } from "@/components/vehicle-health/drill-down/fade";

const ENGINE = "engine-bay";
const WHEELS = "wheels";

const focusing: FocusState = { phase: "focusing", systemId: ENGINE };
const focused: FocusState = { phase: "focused", systemId: ENGINE };
const exiting: FocusState = { phase: "exiting", systemId: ENGINE };

const run = (start: FocusState, events: readonly FocusEvent[]) => events.reduce(focusReducer, start);

describe("focusReducer transitions", () => {
  it("VIEW-20 starts idle and opens a system into the focusing phase", () => {
    expect(IDLE).toEqual({ phase: "idle" });
    expect(focusReducer(IDLE, { type: "open", systemId: ENGINE })).toEqual(focusing);
  });

  it("VIEW-20 moves from focusing to focused when the camera arrives", () => {
    expect(focusReducer(focusing, { type: "transition-end", phase: "focusing", systemId: ENGINE })).toEqual(focused);
  });

  it("VIEW-24 starts exiting from focused and returns to idle when the camera is back", () => {
    const leaving = focusReducer(focused, { type: "close" });
    expect(leaving).toEqual(exiting);
    expect(focusReducer(leaving, { type: "transition-end", phase: "exiting", systemId: ENGINE })).toEqual(IDLE);
  });

  it("VIEW-29 closes during the focusing phase and ignores the late arrival of the interrupted camera move", () => {
    const leaving = focusReducer(focusing, { type: "close" });
    expect(leaving).toEqual(exiting);
    expect(focusReducer(leaving, { type: "transition-end", phase: "focusing", systemId: ENGINE })).toBe(leaving);
  });

  it("VIEW-29 walks the whole cycle: open, arrive, close, arrive back", () => {
    const end = run(IDLE, [
      { type: "open", systemId: WHEELS },
      { type: "transition-end", phase: "focusing", systemId: WHEELS },
      { type: "close" },
      { type: "transition-end", phase: "exiting", systemId: WHEELS },
    ]);
    expect(end).toEqual(IDLE);
  });

  it("VIEW-18 resets from every phase to idle (a shell change or a fallback)", () => {
    for (const state of [focusing, focused, exiting]) {
      expect(focusReducer(state, { type: "reset" })).toEqual(IDLE);
    }
  });

  it("VIEW-29 keeps the same object when a reset hits idle", () => {
    expect(focusReducer(IDLE, { type: "reset" })).toBe(IDLE);
  });
});

describe("focusReducer ignores events that do not belong to the phase", () => {
  it("VIEW-29 a repeated open is idempotent in focusing and in focused", () => {
    expect(focusReducer(focusing, { type: "open", systemId: ENGINE })).toBe(focusing);
    expect(focusReducer(focused, { type: "open", systemId: ENGINE })).toBe(focused);
  });

  it("VIEW-23 an open for another system does not move a focused system", () => {
    expect(focusReducer(focusing, { type: "open", systemId: WHEELS })).toBe(focusing);
    expect(focusReducer(focused, { type: "open", systemId: WHEELS })).toBe(focused);
  });

  it("VIEW-29 an open during exiting is ignored", () => {
    expect(focusReducer(exiting, { type: "open", systemId: ENGINE })).toBe(exiting);
    expect(focusReducer(exiting, { type: "open", systemId: WHEELS })).toBe(exiting);
  });

  it("VIEW-24 a close in the overview and a repeated close while exiting change nothing", () => {
    expect(focusReducer(IDLE, { type: "close" })).toBe(IDLE);
    expect(focusReducer(exiting, { type: "close" })).toBe(exiting);
  });

  it("VIEW-18 an arrival tagged with another phase or another system returns the same object", () => {
    expect(focusReducer(focusing, { type: "transition-end", phase: "exiting", systemId: ENGINE })).toBe(focusing);
    expect(focusReducer(focusing, { type: "transition-end", phase: "focusing", systemId: WHEELS })).toBe(focusing);
    expect(focusReducer(focused, { type: "transition-end", phase: "focusing", systemId: ENGINE })).toBe(focused);
    expect(focusReducer(exiting, { type: "transition-end", phase: "focusing", systemId: ENGINE })).toBe(exiting);
    expect(focusReducer(exiting, { type: "transition-end", phase: "exiting", systemId: WHEELS })).toBe(exiting);
    expect(focusReducer(IDLE, { type: "transition-end", phase: "focusing", systemId: ENGINE })).toBe(IDLE);
    expect(focusReducer(IDLE, { type: "transition-end", phase: "exiting", systemId: ENGINE })).toBe(IDLE);
  });
});

describe("focus selectors", () => {
  it("VIEW-23 reports the active system only while focusing or focused", () => {
    expect(activeSystemId(IDLE)).toBeNull();
    expect(activeSystemId(focusing)).toBe(ENGINE);
    expect(activeSystemId(focused)).toBe(ENGINE);
    expect(activeSystemId(exiting)).toBeNull();
  });

  it("VIEW-24 offers the system hotspots in idle and while exiting only", () => {
    expect(showsSystemHotspots(IDLE)).toBe(true);
    expect(showsSystemHotspots(exiting)).toBe(true);
    expect(showsSystemHotspots(focusing)).toBe(false);
    expect(showsSystemHotspots(focused)).toBe(false);
  });

  it("VIEW-41 offers no system hotspot, and so no contains-selected-part marker, for the focused system", () => {
    expect(showsSystemHotspots(focusing)).toBe(false);
    expect(showsSystemHotspots(focused)).toBe(false);
    expect(activeSystemId(focused)).toBe(ENGINE);
  });

  it("VIEW-17 aims the shell at the ghost opacity while focusing or focused and at opaque otherwise", () => {
    expect(shellOpacityTarget(focusing)).toBe(GHOST_OPACITY);
    expect(shellOpacityTarget(focused)).toBe(GHOST_OPACITY);
    expect(shellOpacityTarget(exiting)).toBe(1);
    expect(shellOpacityTarget(IDLE)).toBe(1);
  });
});

describe("autoRotateEnabled", () => {
  it("VIEW-04 rotates when idle, nothing is selected and motion is allowed", () => {
    expect(autoRotateEnabled({ state: IDLE, selectedPartId: null, reducedMotion: false })).toBe(true);
  });

  it("VIEW-04 pauses while a part is selected", () => {
    expect(autoRotateEnabled({ state: IDLE, selectedPartId: "engine-oil", reducedMotion: false })).toBe(false);
  });

  it("VIEW-07 never rotates when reduced motion is preferred", () => {
    expect(autoRotateEnabled({ state: IDLE, selectedPartId: null, reducedMotion: true })).toBe(false);
  });

  it("VIEW-28 pauses in every phase except idle and resumes after leaving only with nothing selected", () => {
    for (const state of [focusing, focused, exiting]) {
      expect(autoRotateEnabled({ state, selectedPartId: null, reducedMotion: false })).toBe(false);
    }
    expect(autoRotateEnabled({ state: IDLE, selectedPartId: null, reducedMotion: false })).toBe(true);
    expect(autoRotateEnabled({ state: IDLE, selectedPartId: "tires", reducedMotion: false })).toBe(false);
  });
});
