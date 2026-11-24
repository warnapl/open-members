/**
 * Sign-in throttle (sign-in spec, Proposed Solution). Pure apart from its in-memory state;
 * the clock is injected so tests control time.
 *
 * - Only failed credential attempts count. A success clears that email's counter.
 * - Per normalized email: after `emailLimit` failures within a window that starts at the
 *   first failure, every attempt is throttled until the window ends, even with the right
 *   password.
 * - Per client IP (only when a trusted proxy supplies it): after `ipLimit` failures within
 *   the window, across any emails.
 * - At most `maxKeys` entries; when full, the oldest is evicted. Expired entries are
 *   dropped on access. State resets on restart (accepted for a single self-hosted MVP).
 */

export type ThrottleKeyType = "email" | "ip";

export interface ThrottleSubject {
  email: string;
  /** Null when no trusted proxy supplies the client address. */
  ip: string | null;
}

export type ThrottleDecision = { allowed: true } | { allowed: false; keyType: ThrottleKeyType };

export interface SignInThrottle {
  check(subject: ThrottleSubject): ThrottleDecision;
  recordFailure(subject: ThrottleSubject): void;
  recordSuccess(subject: ThrottleSubject): void;
}

export interface SignInThrottleOptions {
  now?: () => number;
  windowMs?: number;
  emailLimit?: number;
  ipLimit?: number;
  maxKeys?: number;
}

interface Entry {
  failures: number;
  windowStart: number;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function createSignInThrottle({
  now = () => Date.now(),
  windowMs = 15 * 60 * 1000,
  emailLimit = 5,
  ipLimit = 20,
  maxKeys = 10_000,
}: SignInThrottleOptions = {}): SignInThrottle {
  // Insertion order doubles as age order, so the first key is the oldest.
  const entries = new Map<string, Entry>();

  const keysOf = (subject: ThrottleSubject) => ({
    email: `email:${normalizeEmail(subject.email)}`,
    ip: subject.ip === null ? null : `ip:${subject.ip}`,
  });

  function live(key: string): Entry | undefined {
    const entry = entries.get(key);
    if (entry && now() - entry.windowStart >= windowMs) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  }

  function addFailure(key: string): void {
    const entry = live(key);
    if (entry) {
      entry.failures += 1;
      return;
    }
    if (entries.size >= maxKeys) {
      const oldest = entries.keys().next();
      if (!oldest.done) entries.delete(oldest.value);
    }
    entries.set(key, { failures: 1, windowStart: now() });
  }

  return {
    check(subject) {
      const keys = keysOf(subject);
      if ((live(keys.email)?.failures ?? 0) >= emailLimit) {
        return { allowed: false, keyType: "email" };
      }
      if (keys.ip !== null && (live(keys.ip)?.failures ?? 0) >= ipLimit) {
        return { allowed: false, keyType: "ip" };
      }
      return { allowed: true };
    },
    recordFailure(subject) {
      const keys = keysOf(subject);
      addFailure(keys.email);
      if (keys.ip !== null) addFailure(keys.ip);
    },
    recordSuccess(subject) {
      entries.delete(keysOf(subject).email);
    },
  };
}

/**
 * The client address for the per-IP limit. Only behind a trusted proxy, and then only the
 * last `x-forwarded-for` hop, the one that proxy appended. Without a trusted proxy a
 * client-supplied header is ignored, because Next's `headers()` exposes no socket address.
 */
export function clientIp(forwardedFor: string | null, trustProxy: boolean): string | null {
  if (!trustProxy || !forwardedFor) return null;
  const hops = forwardedFor
    .split(",")
    .map((hop) => hop.trim())
    .filter((hop) => hop.length > 0);
  return hops.at(-1) ?? null;
}
