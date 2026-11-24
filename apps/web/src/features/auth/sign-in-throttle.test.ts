import { describe, expect, it } from "vitest";
import {
  clientIp,
  createSignInThrottle,
  type AttemptOutcome,
  type ThrottleSubject,
} from "./sign-in-throttle";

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

type Throttle = ReturnType<typeof createSignInThrottle>;

function start(throttle: Throttle, subject: ThrottleSubject = ewa) {
  const attempt = throttle.start(subject);
  if (!attempt.allowed) throw new Error(`Unexpected throttle: ${attempt.reason}`);
  return attempt;
}

function check(throttle: Throttle, subject: ThrottleSubject = ewa) {
  const attempt = throttle.start(subject);
  if (!attempt.allowed) return attempt;
  attempt.finish("unavailable");
  return { allowed: true };
}

function fail(throttle: Throttle, subject: ThrottleSubject = ewa, times = 1) {
  for (let i = 0; i < times; i += 1) start(throttle, subject).finish("invalid_credentials");
}

describe("per-email limit", () => {
  it("still allows the attempt after the fourth failure, so the fifth gets the generic error", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, ewa, 4);

    expect(check(throttle)).toEqual({ allowed: true });
  });

  it("throttles the sixth attempt after five failures, whatever the password", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, ewa, 5);

    expect(check(throttle)).toEqual({ allowed: false, reason: "email" });
  });

  it("counts the email case- and whitespace-insensitively", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, { email: " EWA@Example.test ", ip: null }, 5);

    expect(check(throttle)).toEqual({ allowed: false, reason: "email" });
  });

  it("allows attempts again once the 15-minute window from the first failure ends", () => {
    const { throttle, advance } = throttleWithClock();
    fail(throttle, ewa);
    advance(10 * MINUTE);
    fail(throttle, ewa, 4);

    advance(5 * MINUTE - 1);
    expect(check(throttle)).toEqual({ allowed: false, reason: "email" });

    advance(1);
    expect(check(throttle)).toEqual({ allowed: true });
  });

  it("clears the email's counter after a successful sign-in", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, ewa, 4);
    start(throttle).finish("success");
    fail(throttle, ewa, 4);

    expect(check(throttle)).toEqual({ allowed: true });
  });

  it("does not affect other emails", () => {
    const { throttle } = throttleWithClock();
    fail(throttle, ewa, 5);

    expect(check(throttle, { email: "kuba@example.test", ip: null })).toEqual({ allowed: true });
  });
});

describe("per-IP limit", () => {
  const fromIp = (n: number) => ({ email: `user-${n}@example.test`, ip: "203.0.113.7" });

  it("throttles the 21st attempt from one IP after 20 failures across emails", () => {
    const { throttle } = throttleWithClock();
    for (let index = 0; index < 19; index += 1) fail(throttle, fromIp(index));
    expect(check(throttle, fromIp(99))).toEqual({ allowed: true });

    fail(throttle, fromIp(19));
    expect(check(throttle, fromIp(99))).toEqual({ allowed: false, reason: "ip" });
  });

  it("does not apply when no trusted proxy supplies the address", () => {
    const { throttle } = throttleWithClock();
    for (let index = 0; index < 25; index += 1)
      fail(throttle, { email: `u-${index}@example.test`, ip: null });

    expect(check(throttle, { email: "new@example.test", ip: null })).toEqual({ allowed: true });
  });

  it("is not cleared by a successful sign-in", () => {
    const { throttle } = throttleWithClock();
    for (let index = 0; index < 19; index += 1) fail(throttle, fromIp(index));
    start(throttle, fromIp(0)).finish("success");
    fail(throttle, fromIp(19));

    expect(check(throttle, fromIp(0))).toEqual({ allowed: false, reason: "ip" });
  });
});

describe("in-flight capacity", () => {
  const otherEmail = { email: "kuba@example.test", ip: null };
  const outcomes: AttemptOutcome[] = ["success", "invalid_credentials", "unavailable"];

  it.each(outcomes)("settles an email and IP reservation once on %s", (outcome) => {
    const throttle = createSignInThrottle({ emailLimit: 1, ipLimit: 1 });
    const ip = "203.0.113.7";
    const attempt = start(throttle, { ...ewa, ip });

    expect(throttle.start(ewa)).toEqual({ allowed: false, reason: "email" });
    expect(throttle.start({ ...otherEmail, ip })).toEqual({ allowed: false, reason: "ip" });

    attempt.finish(outcome);
    attempt.finish("invalid_credentials");
    if (outcome === "invalid_credentials") {
      expect(check(throttle)).toEqual({ allowed: false, reason: "email" });
      expect(check(throttle, { ...otherEmail, ip })).toEqual({ allowed: false, reason: "ip" });
    } else {
      expect(check(throttle, { ...ewa, ip })).toEqual({ allowed: true });
    }
  });

  it("bounds pending keys and restores capacity when a verification finishes", () => {
    const throttle = createSignInThrottle({ maxKeys: 1 });
    const attempt = start(throttle);

    expect(throttle.start(otherEmail)).toEqual({ allowed: false, reason: "capacity" });
    attempt.finish("unavailable");
    expect(check(throttle, otherEmail)).toEqual({ allowed: true });
  });
});

describe("memory bound", () => {
  it("evicts the oldest entry when a new key would exceed the cap", () => {
    const { throttle } = throttleWithClock({ maxKeys: 10_000 });
    fail(throttle, { email: "oldest@example.test", ip: null }, 5);
    for (let index = 0; index < 9_999; index += 1)
      fail(throttle, { email: `u-${index}@example.test`, ip: null });
    expect(check(throttle, { email: "oldest@example.test", ip: null }).allowed).toBe(false);

    fail(throttle, { email: "key-10001@example.test", ip: null });

    expect(check(throttle, { email: "oldest@example.test", ip: null })).toEqual({ allowed: true });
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
