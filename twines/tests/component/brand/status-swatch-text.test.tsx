import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PartList } from "@/components/vehicle-health/PartList";
import { StatusBadge } from "@/components/vehicle-health/StatusBadge";
import { STATUS_LABEL } from "@/components/vehicle-health/part-rows";
import type { HealthStatus } from "@/domain/part-health/health-estimator";
import { PART_ROWS } from "../vehicle-health/fixtures";

afterEach(cleanup);

const STATUSES: readonly HealthStatus[] = ["green", "yellow", "orange", "red"];

describe("status swatch is never the only signal", () => {
  it.each(STATUSES)("THEME-30 the %s swatch keeps its status text beside it", (status) => {
    const { container } = render(<StatusBadge status={status} />);

    const swatch = container.querySelector("[data-status]");
    expect(swatch).toHaveAttribute("data-status", status);
    expect(swatch).toHaveAttribute("aria-hidden", "true");
    expect(swatch?.nextElementSibling).toHaveTextContent(STATUS_LABEL[status]);
  });

  it("THEME-30 every part row pairs a swatch with its status text", () => {
    render(<PartList parts={PART_ROWS} selectedPartId={null} onSelect={() => undefined} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(PART_ROWS.length);
    items.forEach((item, index) => {
      const { status } = PART_ROWS[index];
      expect(item.querySelector(`[data-status="${status}"]`)).not.toBeNull();
      expect(within(item).getByText(STATUS_LABEL[status])).toBeVisible();
    });
  });
});
