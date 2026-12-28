import { describe, expect, it } from "vitest";
import { isQuotaError, withRetry } from "../src/server/services/retry.js";

describe("retry and quota handling", () => {
  it("detects quota errors", () => {
    expect(isQuotaError({ status: 429 })).toBe(true);
    expect(isQuotaError(new Error("userRateLimitExceeded"))).toBe(true);
  });

  it("retries transient failures", async () => {
    let attempts = 0;
    const result = await withRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) {
          throw Object.assign(new Error("transient"), { status: 503 });
        }
        return "ok";
      },
      { retries: 4, baseDelayMs: 1, maxDelayMs: 5 },
    );
    expect(result).toBe("ok");
    expect(attempts).toBe(3);
  });
});
