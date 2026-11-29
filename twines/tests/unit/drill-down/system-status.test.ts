import { describe, expect, it } from "vitest";
import {
  focusAnnouncement,
  systemAttention,
  systemContainingPart,
  systemHotspotLabel,
} from "@/components/vehicle-health/drill-down/system-status";
import type { SceneLayout } from "@/components/vehicle-health/assets/scene-layout";
import type { PartRow } from "@/components/vehicle-health/part-rows";
import type { PartId } from "@/domain/part-health/catalog";
import type { HealthStatus } from "@/domain/part-health/health-estimator";
import { PART_ROWS } from "../../component/vehicle-health/fixtures";

const ENGINE_PARTS: readonly PartId[] = ["engine-oil", "oil-filter", "air-filter", "spark-plugs", "coolant", "battery"];
const WHEEL_PARTS: readonly PartId[] = ["tires", "brake-pads"];

/** The fixture rows with the given statuses replaced. */
function rowsWith(statuses: Partial<Record<PartId, HealthStatus>>): PartRow[] {
  return PART_ROWS.map((row) => ({ ...row, status: statuses[row.partId] ?? "green" }));
}

const SYSTEMS: SceneLayout["systems"] = [
  { id: "engine-bay", label: "Engine bay", anchor: [1, 1, 0], partIds: ENGINE_PARTS, focusBox: { min: [0, 0, 0], max: [1, 1, 1] } },
  { id: "wheels", label: "Wheels and brakes", anchor: [1, 0, 1], partIds: WHEEL_PARTS, focusBox: { min: [0, 0, 0], max: [1, 1, 1] } },
];

describe("systemAttention", () => {
  it("VIEW-31 returns the worst child status", () => {
    const rows = rowsWith({ "oil-filter": "yellow", "air-filter": "orange", coolant: "red" });
    expect(systemAttention(ENGINE_PARTS, rows)).toBe("red");
  });

  it("VIEW-31 ignores statuses of parts outside the system", () => {
    const rows = rowsWith({ tires: "red", "engine-oil": "yellow" });
    expect(systemAttention(ENGINE_PARTS, rows)).toBe("yellow");
    expect(systemAttention(WHEEL_PARTS, rows)).toBe("red");
  });

  it("VIEW-32 one yellow part is enough", () => {
    expect(systemAttention(WHEEL_PARTS, rowsWith({ tires: "yellow" }))).toBe("yellow");
  });

  it("VIEW-33 returns null when every part is green", () => {
    expect(systemAttention(ENGINE_PARTS, rowsWith({}))).toBeNull();
    expect(systemAttention(WHEEL_PARTS, rowsWith({}))).toBeNull();
  });

  it("VIEW-33 returns null for a system with no parts or whose parts have no row", () => {
    expect(systemAttention([], PART_ROWS)).toBeNull();
    expect(systemAttention(ENGINE_PARTS, [])).toBeNull();
  });

  it("VIEW-34 is recomputed from the rows it is given: after the only orange part is serviced it is null", () => {
    expect(systemAttention(ENGINE_PARTS, rowsWith({ "engine-oil": "orange" }))).toBe("orange");
    expect(systemAttention(ENGINE_PARTS, rowsWith({}))).toBeNull();
  });

  it("VIEW-36 does not change the rows it reads", () => {
    const rows = rowsWith({ "engine-oil": "orange" });
    const before = JSON.stringify(rows);
    systemAttention(ENGINE_PARTS, rows);
    expect(JSON.stringify(rows)).toBe(before);
  });
});

describe("systemContainingPart", () => {
  it("VIEW-37 finds the system that holds the selected part", () => {
    expect(systemContainingPart(SYSTEMS, "engine-oil")).toBe("engine-bay");
    expect(systemContainingPart(SYSTEMS, "brake-pads")).toBe("wheels");
  });

  it("VIEW-38 returns null when nothing is selected", () => {
    expect(systemContainingPart(SYSTEMS, null)).toBeNull();
  });

  it("VIEW-38 returns null for a part no system holds and when there are no systems", () => {
    expect(systemContainingPart([SYSTEMS[0]!], "tires")).toBeNull();
    expect(systemContainingPart([], "engine-oil")).toBeNull();
  });

  it("VIEW-39 follows the selection from one system to the other", () => {
    expect(systemContainingPart(SYSTEMS, "engine-oil")).toBe("engine-bay");
    expect(systemContainingPart(SYSTEMS, "brake-pads")).toBe("wheels");
  });
});

describe("systemHotspotLabel", () => {
  it("VIEW-42 is only the label when there is nothing to report", () => {
    expect(systemHotspotLabel({ label: "Engine bay", attention: null, selectedPartName: null })).toBe("Engine bay");
  });

  it("VIEW-35 names the attention status as text", () => {
    expect(systemHotspotLabel({ label: "Engine bay", attention: "orange", selectedPartName: null })).toBe("Engine bay, attention: Orange");
    expect(systemHotspotLabel({ label: "Wheels and brakes", attention: "yellow", selectedPartName: null })).toBe("Wheels and brakes, attention: Yellow");
    expect(systemHotspotLabel({ label: "Engine bay", attention: "red", selectedPartName: null })).toBe("Engine bay, attention: Red");
  });

  it("VIEW-37 states that the system contains the selected part", () => {
    expect(systemHotspotLabel({ label: "Engine bay", attention: null, selectedPartName: "Engine oil" })).toBe(
      "Engine bay, contains the selected part: Engine oil",
    );
  });

  it("VIEW-40 carries the attention status and the selected part together", () => {
    expect(systemHotspotLabel({ label: "Engine bay", attention: "orange", selectedPartName: "Engine oil" })).toBe(
      "Engine bay, attention: Orange, contains the selected part: Engine oil",
    );
  });
});

describe("focusAnnouncement", () => {
  const ENGINE = { label: "Engine bay", partIds: ENGINE_PARTS };

  it("VIEW-30 says nothing in the overview, so a screen reader is not interrupted", () => {
    expect(focusAnnouncement({ phase: "idle" }, null)).toBeNull();
  });

  it.each(["focusing", "focused"] as const)("VIEW-30 tells a screen reader which system opened, how many parts it offers and how to leave while %s", (phase) => {
    expect(focusAnnouncement({ phase, systemId: "engine-bay" }, ENGINE)).toBe(
      "Engine bay opened: 6 parts can be selected. Press Escape or use the Back to overview button to return.",
    );
  });

  it("VIEW-30 uses the singular for a system with one part", () => {
    expect(focusAnnouncement({ phase: "focused", systemId: "x" }, { label: "Brakes", partIds: ["brake-pads"] })).toBe(
      "Brakes opened: 1 part can be selected. Press Escape or use the Back to overview button to return.",
    );
  });

  it("VIEW-30 announces the return to the overview while leaving", () => {
    expect(focusAnnouncement({ phase: "exiting", systemId: "engine-bay" }, ENGINE)).toBe("Back to the overview.");
  });

  it("falls back to a neutral wording for a system the layout does not know", () => {
    expect(focusAnnouncement({ phase: "focused", systemId: "gone" }, null)).toBe(
      "System opened: its parts can be selected. Press Escape or use the Back to overview button to return.",
    );
  });
});
