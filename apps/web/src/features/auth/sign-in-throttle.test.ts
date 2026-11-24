import { describe, expect, it } from "vitest";
import { clientIp, createSignInThrottle } from "./sign-in-throttle";

const MINUTE = 60 * 1000;

function throttleWithClock(options: { maxKeys?: number } = {}) {
  let time = 0;
  const throttle = createSignInThrottle({ now: () => time, ...options });
  return {
    throttle,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

const ewa = { email: "ewa@example.test", ip: null };

function fail(throttle: ReturnType<typeof createSignInThrottle>, subject = ewa, times = 1) {
  for (let i = 0; i < times; i += 1) throttle.recordFailure(subject);
}

describe("per-email limit", () => {
  it("still allows the attempt after the fourth failure, so the fifth gets the generic error", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, ewa, 4);

    expect(throttle.check(ewa)).toEqual({ allowed: true });
  });

  it("throttles the sixth attempt after five failures, whatever the password", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, ewa, 5);

    expect(throttle.check(ewa)).toEqual({ allowed: false, keyType: "email" });
  });

  it("counts the email case- and whitespace-insensitively", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, { email: " EWA@Example.test ", ip: null }, 5);

    expect(throttle.check(ewa)).toEqual({ allowed: false, keyType: "email" });
  });

  it("allows attempts again once the 15-minute window from the first failure ends", () => {
    const { throttle, advance } = throttleWithClock();
    fail(throttle, ewa);
    advance(10 * MINUTE);
    fail(throttle, ewa, 4);

    advance(5 * MINUTE - 1);
    expect(throttle.check(ewa)).toEqual({ allowed: false, keyType: "email" });

    advance(1);
    expect(throttle.check(ewa)).toEqual({ allowed: true });
  });

  it("clears the email's counter after a successful sign-in", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, ewa, 4);
    throttle.recordSuccess(ewa);
    fail(throttle, ewa, 4);

    expect(throttle.check(ewa)).toEqual({ allowed: true });
  });

  it("does not affect other emails", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, ewa, 5);

    expect(throttle.check({ email: "kuba@example.test", ip: null })).toEqual({ allowed: true });
  });
});

describe("per-IP limit", () => {
  const fromIp = (n: number) => ({ email: `user-${n}@example.test`, ip: "203.0.113.7" });

  it("throttles the 21st attempt from one IP after 20 failures across emails", () => {
    const { throttle } = throttleWithClock();
    for (let n = 0; n < 19; n += 1) throttle.recordFailure(fromIp(n));
    expect(throttle.check(fromIp(99))).toEqual({ allowed: true });

    throttle.recordFailure(fromIp(19));
    expect(throttle.check(fromIp(99))).toEqual({ allowed: false, keyType: "ip" });
  });

  it("does not apply when no trusted proxy supplies the address", () => {
    const { throttle } = throttleWithClock();
    for (let n = 0; n < 25; n += 1)
      throttle.recordFailure({ email: `u-${n}@example.test`, ip: null });

    expect(throttle.check({ email: "new@example.test", ip: null })).toEqual({ allowed: true });
  });

  it("is not cleared by a successful sign-in", () => {
    const { throttle } = throttleWithClock();
    for (let n = 0; n < 20; n += 1) throttle.recordFailure(fromIp(n));
    throttle.recordSuccess(fromIp(0));

    expect(throttle.check(fromIp(0))).toEqual({ allowed: false, keyType: "ip" });
  });
});

describe("memory bound", () => {
  it("evicts the oldest entry when a new key would exceed the cap", () => {
    const { throttle } = throttleWithClock({ maxKeys: 10_000 });
    fail(throttle, { email: "oldest@example.test", ip: null }, 5);
    for (let n = 0; n < 9_999; n += 1)
      throttle.recordFailure({ email: `u-${n}@example.test`, ip: null });
    expect(throttle.check({ email: "oldest@example.test", ip: null }).allowed).toBe(false);

    throttle.recordFailure({ email: "key-10001@example.test", ip: null });

    expect(throttle.check({ email: "oldest@example.test", ip: null })).toEqual({ allowed: true });
  });
});

describe("clientIp", () => {
  it("ignores x-forwarded-for unless the proxy is trusted", () => {
    expect(clientIp("198.51.100.1", false)).toBeNull();
  });

  it("uses only the last hop, which the trusted proxy appended (E14)", () => {
    expect(clientIp("10.0.0.1, 198.51.100.9 , 203.0.113.7", true)).toBe("203.0.113.7");
  });

  it("returns null without the header", () => {
    expect(clientIp(null, true)).toBeNull();
    expect(clientIp(" , ", true)).toBeNull();
  });
});
