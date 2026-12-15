// Match the maximum accepted by Better Auth's email sign-in endpoint.
export const MAX_SIGN_IN_PASSWORD_LENGTH = 128;

// The policy for a password being set (club-setup first-install spec, Q3, Password policy):
// `npm run setup` now, `npm run reset-password` (#124) and S5 later. Sign-in never applies it,
// so demo passwords and existing accounts keep working.

/** The fewest Unicode code points a new password may have. */
export const MIN_NEW_PASSWORD_LENGTH = 16;

export type NewPasswordProblem =
  | "too_short"
  | "too_long"
  | "no_lowercase"
  | "no_uppercase"
  | "no_digit"
  | "no_special"
  | "control_character";

const LOWERCASE = /\p{Ll}/u;
const UPPERCASE = /\p{Lu}/u;
const DIGIT = /[0-9]/;
// The 32 ASCII punctuation and symbol characters (OWASP's list without the space).
const SPECIAL = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/;
const CONTROL = /\p{Cc}/u;

/**
 * Every rule the password breaks, in a fixed order, so a prompt can list them at once; empty
 * when it meets the policy. Checked on the text as entered (Better Auth normalizes to NFKC
 * only when hashing and verifying). The minimum counts code points; the maximum counts UTF-16
 * units, exactly as the sign-in form does, so an accepted password always passes sign-in.
 */
export function newPasswordProblems(password: string): NewPasswordProblem[] {
  const problems: NewPasswordProblem[] = [];
  if ([...password].length < MIN_NEW_PASSWORD_LENGTH) problems.push("too_short");
  if (password.length > MAX_SIGN_IN_PASSWORD_LENGTH) problems.push("too_long");
  if (!LOWERCASE.test(password)) problems.push("no_lowercase");
  if (!UPPERCASE.test(password)) problems.push("no_uppercase");
  if (!DIGIT.test(password)) problems.push("no_digit");
  if (!SPECIAL.test(password)) problems.push("no_special");
  if (CONTROL.test(password)) problems.push("control_character");
  return problems;
}
