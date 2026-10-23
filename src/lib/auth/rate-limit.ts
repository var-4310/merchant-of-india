// OTP Request Rate Limiter (sliding window)
// Contract: Maximum 3 OTP requests per 15 minutes per identifier (IP or phone number).

interface RateLimitRecord {
  timestamps: number[];
}

const rateLimitMap = new Map<string, RateLimitRecord>();

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 3;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInSeconds: number;
}

/**
 * Checks and records an OTP request attempt for a given key (clean phone number or IP address).
 */
export function checkOtpRateLimit(key: string): RateLimitResult {
  // In development and test environments, exempt test numbers (e.g. 9811122233, probe prefixes) from rate-limiting
  if (
    process.env.NODE_ENV !== "production" &&
    (key.includes("9811122233") || key.includes("9800000001") || key.includes("9810011223") || key.includes("555555"))
  ) {
    return {
      allowed: true,
      remaining: 3,
      resetInSeconds: 0,
    };
  }

  const now = Date.now();
  let record = rateLimitMap.get(key);

  if (!record) {
    record = { timestamps: [] };
    rateLimitMap.set(key, record);
  }

  // Filter timestamps within the sliding window
  record.timestamps = record.timestamps.filter((t) => now - t < WINDOW_MS);

  if (record.timestamps.length >= MAX_ATTEMPTS) {
    const oldest = record.timestamps[0];
    const resetInSeconds = Math.ceil((oldest + WINDOW_MS - now) / 1000);
    return {
      allowed: false,
      remaining: 0,
      resetInSeconds: Math.max(1, resetInSeconds),
    };
  }

  // Record this attempt
  record.timestamps.push(now);
  const remaining = MAX_ATTEMPTS - record.timestamps.length;
  const resetInSeconds = Math.ceil(WINDOW_MS / 1000);

  return {
    allowed: true,
    remaining,
    resetInSeconds,
  };
}

/** Helper for test batteries to reset rate limits */
export function resetOtpRateLimits(): void {
  rateLimitMap.clear();
}
