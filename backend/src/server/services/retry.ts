export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

function statusOf(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const err = error as {
    status?: number;
    code?: number | string;
    response?: { status?: number };
  };
  if (typeof err.status === "number") return err.status;
  if (typeof err.response?.status === "number") return err.response.status;
  if (typeof err.code === "number") return err.code;
  return undefined;
}

export function isQuotaError(error: unknown): boolean {
  const status = statusOf(error);
  if (status === 429) return true;
  const message = error instanceof Error ? error.message : String(error);
  return /quota|rate limit|429|userRateLimitExceeded|rateLimitExceeded/i.test(message);
}

export function isTransientError(error: unknown): boolean {
  const status = statusOf(error);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return /ECONNRESET|ETIMEDOUT|ENOTFOUND|socket hang up|transient/i.test(message);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const retries = options.retries ?? 5;
  const baseDelayMs = options.baseDelayMs ?? 250;
  const maxDelayMs = options.maxDelayMs ?? 8000;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const retryable = isTransientError(error) || isQuotaError(error);
      if (!retryable || attempt === retries) {
        throw error;
      }
      const quotaMultiplier = isQuotaError(error) ? 2 : 1;
      const delay = Math.min(
        maxDelayMs,
        baseDelayMs * quotaMultiplier * 2 ** attempt + Math.floor(Math.random() * 100),
      );
      await sleep(delay);
    }
  }

  throw lastError;
}
