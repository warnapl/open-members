import { describe, expect, it } from "vitest";
import {
  MAX_SIGN_IN_PASSWORD_LENGTH,
  MIN_NEW_PASSWORD_LENGTH,
  newPasswordProblems,
} from "./password-policy";
import { signInInputSchema } from "./schemas";

const VALID = "Kaczka-Gumowa-2026";
const SPECIALS = [..."!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"];

function accepted(password: string): void {
  expect(newPasswordProblems(password)).toEqual([]);
  // Every password the policy accepts also passes the sign-in form.
  expect(signInInputSchema.safeParse({ email: "ola@example.org", password }).success).toBe(true);
}

describe("newPasswordProblems", () => {
  it("accepts a password that meets every rule", () => {
    accepted(VALID);
    expect(MIN_NEW_PASSWORD_LENGTH).toBe(16);
  });

  it.each([
    ["Kaczka-Gumowa-1", ["too_short"]],
    ["KACZKA-GUMOWA-2026", ["no_lowercase"]],
    ["kaczka-gumowa-2026", ["no_uppercase"]],
    ["Kaczka-Gumowa-dwa", ["no_digit"]],
    ["KaczkaGumowa20266", ["no_special"]],
    ["Kaczka-Gumowa\t2026", ["control_character"]],
  ] as const)("names the one broken rule of %j", (password, problems) => {
    expect(newPasswordProblems(password)).toEqual(problems);
  });

  it("names every broken rule at once", () => {
    expect(newPasswordProblems("kaczka123")).toEqual(["too_short", "no_uppercase", "no_special"]);
    expect(newPasswordProblems("")).toEqual([
      "too_short",
      "no_lowercase",
      "no_uppercase",
      "no_digit",
      "no_special",
    ]);
  });

  it("counts Polish letters as lowercase and uppercase", () => {
    expect(newPasswordProblems("ĄĘŚĆ-ŻÓŁTA-ŁÓDŹ-1ą")).toEqual([]);
    expect(newPasswordProblems("ąęść-żółta-łódź-1Ą")).toEqual([]);
    expect(newPasswordProblems("ĄĘŚĆ-ŻÓŁTA-ŁÓDŹ-12")).toEqual(["no_lowercase"]);
    expect(newPasswordProblems("ąęść-żółta-łódź-12")).toEqual(["no_uppercase"]);
  });

  it("allows a space but counts it towards no class", () => {
    accepted("Kaczka Gumowa 2026!");
    expect(newPasswordProblems("Kaczka Gumowa 2026")).toEqual(["no_special"]);
  });

  it.each(SPECIALS)("accepts %j as a special character", (special) => {
    accepted(`KaczkaGumowa2026${special}`);
  });

  it("knows exactly 32 special characters", () => {
    expect(SPECIALS).toHaveLength(32);
  });

  it.each(["\t", "\n", "\r", "\u0000", "\u007f"])("refuses the control character %j", (char) => {
    expect(newPasswordProblems(`${VALID}${char}`)).toEqual(["control_character"]);
  });

  it("accepts 128 UTF-16 units and refuses 129", () => {
    const at = `${VALID}${"a".repeat(MAX_SIGN_IN_PASSWORD_LENGTH - VALID.length)}`;
    expect(at).toHaveLength(128);
    accepted(at);
    expect(newPasswordProblems(`${at}a`)).toEqual(["too_long"]);
  });

  it("refuses 127 units followed by an emoji: 128 characters but 129 units", () => {
    const password = `${VALID}${"a".repeat(127 - VALID.length)}🦆`;
    expect([...password]).toHaveLength(128);
    expect(newPasswordProblems(password)).toEqual(["too_long"]);
  });

  it("counts the minimum in code points, so an emoji is one character", () => {
    expect(newPasswordProblems("Kaczka-Gumowa-1🦆")).toEqual([]);
    expect(newPasswordProblems("Kaczka-Gumowa1🦆")).toEqual(["too_short"]);
  });
});
