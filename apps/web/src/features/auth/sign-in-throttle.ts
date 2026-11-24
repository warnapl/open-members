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
 * - A verification in progress temporarily reserves capacity against both limits.
 * - The failure history and active reservations are separately capped at `maxKeys`.
 *   Failure entries expire on access and the oldest is evicted when the history is full.
 *   State resets on restart (accepted for a single self-hosted MVP).
 */

export interface ThrottleSubject {
  email: string;
  /** Null when no trusted proxy supplies the client address. */
  ip: string | null;
}

export type AttemptOutcome = "success" | "invalid_credentials" | "unavailable";

export type ThrottleDecision =
  | { allowed: true; finish(outcome: AttemptOutcome): void }
  | { allowed: false; reason: "email" | "ip" | "capacity" };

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
}: SignInThrottleOptions = {}) {
  // Insertion order doubles as age order, so the first key is the oldest.
  const entries = new Map<string, Entry>();
  // A reservation must stay live even if the corresponding failure entry expires or is evicted.
  const inFlight = new Map<string, number>();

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

  function usedCapacity(key: string): number {
    return (live(key)?.failures ?? 0) + (inFlight.get(key) ?? 0);
  }

  function start({ email, ip }: ThrottleSubject): ThrottleDecision {
    const emailKey = `email:${normalizeEmail(email)}`;
    const ipKey = ip === null ? null : `ip:${ip}`;
    if (usedCapacity(emailKey) >= emailLimit) return { allowed: false, reason: "email" };
    if (ipKey !== null && usedCapacity(ipKey) >= ipLimit) return { allowed: false, reason: "ip" };

    const keys = ipKey === null ? [emailKey] : [emailKey, ipKey];
    const newKeys = keys.filter((key) => !inFlight.has(key)).length;
    if (inFlight.size + newKeys > maxKeys) return { allowed: false, reason: "capacity" };
    for (const key of keys) inFlight.set(key, (inFlight.get(key) ?? 0) + 1);

    let finished = false;
    return {
      allowed: true,
      finish(outcome) {
        if (finished) return;
        finished = true;
        for (const key of keys) {
          const remaining = (inFlight.get(key) ?? 1) - 1;
          if (remaining === 0) inFlight.delete(key);
          else inFlight.set(key, remaining);
          if (outcome === "invalid_credentials") addFailure(key);
        }
        if (outcome === "success") entries.delete(emailKey);
      },
    };
  }

  return { start };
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
