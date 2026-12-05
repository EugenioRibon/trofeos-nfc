import { describe, expect, it } from "vitest";
import { MemoryRateLimiter } from "@/lib/rate-limit";

describe("MemoryRateLimiter", () => {
  it("admite hasta el límite y rechaza después", () => {
    let now = 0;
    const limiter = new MemoryRateLimiter(3, 60_000, () => now);
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("a")).toBe(false);
    expect(limiter.allow("b")).toBe(true); // otra clave no se ve afectada
    now = 60_001;
    expect(limiter.allow("a")).toBe(true); // nueva ventana
  });
});
