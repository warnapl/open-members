// The setup command's text (club-setup first-install spec). English, like the other command
// output; the app's screens are Polish. No message carries a value the person gave: names,
// email, amounts and the password appear only in the interactive confirmation.
import { MAX_SIGN_IN_PASSWORD_LENGTH, MIN_NEW_PASSWORD_LENGTH } from "../auth/password-policy";
import type { NewPasswordProblem } from "../auth/password-policy";
import { ORGANIZATION_NAME_MAX_LENGTH } from "../organization/schemas";
import { safeErrorLabel } from "../../server/safe-error";
import type { SetupDatabaseRefusal } from "./run-setup";
import { EMAIL_MAX_LENGTH, PERSON_NAME_MAX_LENGTH, type SetupAnswerError } from "./schemas";

const ANSWER_MESSAGES: Record<SetupAnswerError, string> = {
  "organization.name_required": "Enter the Organization's name.",
  "organization.name_too_long": `Use at most ${ORGANIZATION_NAME_MAX_LENGTH} characters.`,
  "organization.name_control_character": "Remove the control characters, such as tabs.",
  "person.name_required": "Enter the name.",
  "person.name_too_long": `Use at most ${PERSON_NAME_MAX_LENGTH} characters.`,
  "person.name_control_character": "Remove the control characters, such as tabs.",
  "email.required": "Enter the email address.",
  "email.too_long": `Use at most ${EMAIL_MAX_LENGTH} characters.`,
  "email.invalid": "Enter a valid email address.",
  "currency.unsupported": "Use a supported currency: PLN.",
  "amount.invalid_format": "Enter an amount such as 10 or 10,50.",
  "money.negative": "Enter an amount above zero.",
  "rate.not_positive": "Enter an amount above zero.",
  "amount.too_many_decimals": "The amount has too many decimal places.",
  "amount.too_large": "The amount is too large.",
  "rate.yearly_too_large": "The amount is too large: twelve times it must fit a yearly Rate.",
};

/** The text of an answer's error code; an unknown code (a Zod default) reads generically. */
export function answerMessage(code: string | undefined): string {
  return code !== undefined && Object.hasOwn(ANSWER_MESSAGES, code)
    ? ANSWER_MESSAGES[code as SetupAnswerError]
    : "The answer is not valid.";
}

const NEEDS: Partial<Record<NewPasswordProblem, string>> = {
  too_short: `at least ${MIN_NEW_PASSWORD_LENGTH} characters`,
  no_lowercase: "a lowercase letter",
  no_uppercase: "an uppercase letter",
  no_digit: "a digit",
  no_special: "a special character such as ! ? # or -",
};

function list(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** Every rule the password breaks, in one message: "The password needs …". */
export function passwordMessage(problems: readonly NewPasswordProblem[]): string {
  const sentences: string[] = [];
  const needs = problems.flatMap((problem) => NEEDS[problem] ?? []);
  if (needs.length > 0) sentences.push(`The password needs ${list(needs)}.`);
  if (problems.includes("too_long")) {
    sentences.push(`The password must have at most ${MAX_SIGN_IN_PASSWORD_LENGTH} characters.`);
  }
  if (problems.includes("control_character")) {
    sentences.push("The password must not contain control characters, such as tabs.");
  }
  return sentences.join(" ");
}

/** A refused database, with a sentence of advice. */
export function refusalMessage(refusal: SetupDatabaseRefusal): string {
  switch (refusal.code) {
    case "setup.not_migrated":
      return (
        "setup.not_migrated: the database is missing migrations. " +
        "Run `npm run db:migrate:deploy`, then run setup again."
      );
    case "setup.database_newer":
      return (
        "setup.database_newer: the database has migrations this code does not know. " +
        "Update the code to the version that migrated the database."
      );
    case "setup.already_set_up":
      return (
        `setup.already_set_up: ${refusal.found}\n` +
        `The database already holds ${refusal.found === "organization" ? "an Organization" : "an account"}. ` +
        "Setup runs only on an empty database; to start over, recreate the database."
      );
  }
}

// Node's system error codes, such as `ECONNREFUSED` for an unreachable database (E2).
const SYSTEM_ERROR_CODE = /^E[A-Z]{2,31}$/;

/**
 * An unexpected error by `safeErrorLabel` (a well-formed name and a Prisma or SQLSTATE code)
 * or a Node system error code, never its message, which can hold values.
 */
export function errorSummary(error: unknown): string {
  const label = safeErrorLabel(error);
  const raw =
    typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
  const code =
    label.code ?? (typeof raw === "string" && SYSTEM_ERROR_CODE.test(raw) ? raw : undefined);
  return code === undefined ? label.name : `${label.name} ${code}`;
}

export const HELP = `Usage: npm run setup -- [parameters]

Sets up a fresh Open Members install. Creates the Organization under the slug in
OPEN_MEMBERS_ORG_SLUG, its Rate, and the first Operator, who is not a Member.
Runs only on a database migrated with \`npm run db:migrate:deploy\` that holds no
Organization and no account. In a terminal it asks for every answer not given
as a parameter, then asks you to confirm.

Parameters:
  --org-name <name>        the Organization's name
  --currency <code>        the currency: PLN
  --monthly-rate <amount>  the Rate per month, such as 10 or 10,50; stored per year
  --first-name <name>      the first Operator's first name
  --last-name <name>       the first Operator's last name
  --email <email>          the first Operator's email, used to sign in
  --password-stdin         read the password from piped stdin instead of a prompt
  --yes                    create without asking for confirmation
  -h, --help               show this help

The password is never a parameter. It needs ${MIN_NEW_PASSWORD_LENGTH} to ${MAX_SIGN_IN_PASSWORD_LENGTH} characters with a
lowercase and an uppercase letter, a digit and a special character.
Without a terminal, give every answer as a parameter and pipe the password:
  npm run --silent setup -- --org-name … --password-stdin < password-file

Whoever can run commands on the install can set it up, so setup refuses once
anything exists. To start over, recreate the database.
`;
