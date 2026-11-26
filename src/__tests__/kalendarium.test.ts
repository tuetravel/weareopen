import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("isPublicHoliday", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("does not refetch Kalendarium for concurrent lookups of the same date", async () => {
    const { isPublicHoliday } = await import("@/lib/kalendarium");
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ holliday: false, events: [] }),
    } as Response);

    const [a, b] = await Promise.all([
      isPublicHoliday("2026-06-05"),
      isPublicHoliday("2026-06-05"),
    ]);

    expect(a).toEqual({ holiday: false });
    expect(b).toEqual({ holiday: false });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("does not hammer Kalendarium on repeated requests while it is erroring", async () => {
    const { isPublicHoliday } = await import("@/lib/kalendarium");
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 500 } as Response);

    await isPublicHoliday("2026-06-06");
    await isPublicHoliday("2026-06-06");
    await isPublicHoliday("2026-06-06");

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retries Kalendarium again after the failure TTL expires", async () => {
    const { isPublicHoliday } = await import("@/lib/kalendarium");
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 500 } as Response);

    await isPublicHoliday("2026-06-07");
    vi.advanceTimersByTime(10 * 60 * 1000 + 1);
    await isPublicHoliday("2026-06-07");

    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
