import { describe, expect, it } from "vitest";
import { lagosDayStartIso } from "./lagos-time";

describe("lagosDayStartIso", () => {
  it("returns 23:00 UTC of the previous day for midday in Lagos (UTC+1)", () => {
    // 2026-11-30 12:00 UTC is 2026-11-30 13:00 in Africa/Lagos -> Lagos day starts at 2026-11-29T23:00:00.000Z
    const now = new Date("2026-11-30T12:00:00.000Z");
    expect(lagosDayStartIso(now)).toBe("2026-11-29T23:00:00.000Z");
  });

  it("rolls over to the next Lagos day at 23:00 UTC (00:00 WAT)", () => {
    // 2026-11-30 23:30 UTC is 2026-12-01 00:30 in Africa/Lagos -> Lagos day starts at 2026-11-30T23:00:00.000Z
    const now = new Date("2026-11-30T23:30:00.000Z");
    expect(lagosDayStartIso(now)).toBe("2026-11-30T23:00:00.000Z");
  });

  it("stays on the same Lagos day just before 23:00 UTC (23:59 WAT)", () => {
    // 2026-11-30 22:59 UTC is 2026-11-30 23:59 in Africa/Lagos
    const now = new Date("2026-11-30T22:59:59.000Z");
    expect(lagosDayStartIso(now)).toBe("2026-11-29T23:00:00.000Z");
  });
});
