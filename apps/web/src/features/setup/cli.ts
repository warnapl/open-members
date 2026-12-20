// `npm run setup` (club-setup first-install spec, Proposed Solution). Every outside effect
// is injected, so tests drive the whole flow with in-memory streams. The stages run in a
// fixed order and each has its exit code, so `--help` and a wrong parameter never touch the
// environment or the database:
//   0 parse the parameters (help 0, invalid_input 2) · 1 read the environment (2)
//   2 check the database (1) · 3 collect the answers (missing_input 2; Ctrl+C/D 130)
//   4 confirm (cancelled 1) · 5 write (already_set_up or failed 1)
import { parseArgs } from "node:util";
import type { CurrencyCode, Money } from "@open-members/core";
import type { z } from "zod";
import { newPasswordProblems } from "../auth/password-policy";
import { formatMoney } from "../money/format";
import { authUrlSchema, databaseUrlSchema, orgSlugSchema } from "../../server/env-schemas";
import { answerMessage, errorSummary, HELP, passwordMessage, refusalMessage } from "./messages";
import { SetupRefusedError } from "./run-setup";
import {
  currencySchema,
  monthlyRateSchema,
  operatorEmailSchema,
  organizationNameSchema,
  personNameSchema,
  type MonthlyRate,
  type SetupInput,
} from "./schemas";
import {
  PromptAbortedError,
  TerminalInput,
  type TerminalInputStream,
  type TerminalOutputStream,
} from "./terminal";

/** The database as the command uses it; the entry builds it from a Prisma client. */
export interface SetupDatabase {
  check(migrationNames: readonly string[]): Promise<void>;
  write(input: SetupInput, now: Date): Promise<unknown>;
  close(): Promise<void>;
}

export interface SetupCliIo {
  argv: readonly string[];
  stdin: TerminalInputStream;
  stdout: TerminalOutputStream;
  stderr: { write(text: string): unknown };
  now: () => Date;
  /** Stage 1: the environment with `.env.local` and `.env` loaded. */
  loadEnv: () => Record<string, string | undefined>;
  /** Stage 2: a connection to `DATABASE_URL`. */
  openDatabase: (databaseUrl: string) => SetupDatabase;
  /** Stage 2: the committed migrations. */
  migrationNames: () => readonly string[];
  /**
   * Where SIGINT arrives (`process`). Ctrl+C at an echoed prompt raises it. While answers are
   * collected and confirmed (stages 3 and 4), the command listens and turns it into the same
   * abort as Ctrl+C at the hidden prompt: exit 130, nothing written. Outside those stages it
   * does not listen, so Ctrl+C still ends a hanging connection or write at once; an
   * interrupted transaction rolls back.
   */
  signals: {
    on(event: "SIGINT", listener: () => void): unknown;
    off(event: "SIGINT", listener: () => void): unknown;
  };
}

export const EXIT = { ok: 0, refused: 1, invalid: 2, aborted: 130 } as const;

const DEFAULT_CURRENCY = "PLN";

const OPTIONS = {
  "org-name": { type: "string" },
  currency: { type: "string" },
  "monthly-rate": { type: "string" },
  "first-name": { type: "string" },
  "last-name": { type: "string" },
  email: { type: "string" },
  "password-stdin": { type: "boolean" },
  yes: { type: "boolean" },
  help: { type: "boolean", short: "h" },
} as const;

type TextOption = "org-name" | "currency" | "monthly-rate" | "first-name" | "last-name" | "email";
type Given = Partial<Record<TextOption, string>> & {
  passwordStdin: boolean;
  yes: boolean;
  help: boolean;
};

/** A refusal that ends the command with a message and an exit code. */
class Stop extends Error {
  constructor(
    readonly exitCode: number,
    readonly text: string,
  ) {
    super(text);
  }
}

/**
 * Stage 0. Parses without echoing anything given. An unknown parameter or a stray argument is
 * not named: either could be a password typed in the wrong place (`--Kaczka-2026!`). Known
 * parameters are named, by their names in `OPTIONS` only.
 */
function parseParameters(argv: readonly string[]): Given {
  const { tokens } = parseArgs({
    args: [...argv],
    options: OPTIONS,
    strict: false,
    allowPositionals: true,
    tokens: true,
  });
  const given: Given = { passwordStdin: false, yes: false, help: false };
  const problems = new Set<string>();
  for (const token of tokens) {
    if (token.kind === "option-terminator") continue;
    if (token.kind === "positional") {
      problems.add("an unexpected argument; every answer is a named parameter");
      continue;
    }
    if (!Object.hasOwn(OPTIONS, token.name)) {
      problems.add("an unknown parameter; see `npm run setup -- --help`");
      continue;
    }
    const name = token.name as keyof typeof OPTIONS;
    if (OPTIONS[name].type === "boolean") {
      if (token.value !== undefined) problems.add(`--${name} takes no value`);
      else if (name === "password-stdin") given.passwordStdin = true;
      else if (name === "yes") given.yes = true;
      else given.help = true;
      continue;
    }
    // `--email --yes` would read `--yes` as the email; a value starting with "-" needs "=".
    if (token.value === undefined || (!token.inlineValue && token.value.startsWith("-"))) {
      problems.add(`--${name} needs a value`);
      continue;
    }
    given[name as TextOption] = token.value;
  }
  if (given.help) return given;
  if (problems.size > 0) {
    throw new Stop(EXIT.invalid, `setup.invalid_input: ${[...problems].join("; ")}`);
  }
  return given;
}

type Parse<T> = { ok: true; value: T } | { ok: false; message: string };

function check<T>(schema: z.ZodType<T>, text: string): Parse<T> {
  const result = schema.safeParse(text);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, message: answerMessage(result.error.issues[0]?.message) };
}

/**
 * How each answer is read, the same for a parameter (stage 0) and a prompt (stage 3). The
 * Rate's rule depends on the currency.
 */
const READ = {
  "org-name": (text: string) => check(organizationNameSchema, text),
  currency: (text: string) => check(currencySchema, text),
  "monthly-rate": (currency: CurrencyCode) => (text: string) =>
    check(monthlyRateSchema(currency), text),
  "first-name": (text: string) => check(personNameSchema, text),
  "last-name": (text: string) => check(personNameSchema, text),
  email: (text: string) => check(operatorEmailSchema, text),
} as const satisfies Record<TextOption, unknown>;

interface Answers {
  organizationName?: string;
  currency?: CurrencyCode;
  rate?: MonthlyRate;
  firstName?: string;
  lastName?: string;
  email?: string;
}

/** Stage 0: every given value is checked before anything else happens. */
function checkGiven(given: Given): Answers {
  const answers: Answers = {};
  const problems: string[] = [];
  const take = <T>(option: TextOption, parse: (text: string) => Parse<T>, set: (v: T) => void) => {
    const text = given[option];
    if (text === undefined) return;
    const parsed = parse(text);
    if (parsed.ok) set(parsed.value);
    else problems.push(`--${option}: ${parsed.message}`);
  };
  take("org-name", READ["org-name"], (v) => (answers.organizationName = v));
  take("currency", READ.currency, (v) => (answers.currency = v));
  // The Rate is read in the given currency, or the default one the prompt would offer; a
  // currency typed later at the prompt reads it again (stage 3).
  const rateCurrency = answers.currency ?? currencySchema.parse(DEFAULT_CURRENCY);
  take("monthly-rate", READ["monthly-rate"](rateCurrency), (v) => (answers.rate = v));
  take("first-name", READ["first-name"], (v) => (answers.firstName = v));
  take("last-name", READ["last-name"], (v) => (answers.lastName = v));
  take("email", READ.email, (v) => (answers.email = v));
  if (problems.length > 0) {
    throw new Stop(EXIT.invalid, `setup.invalid_input: ${problems.join("; ")}`);
  }
  return answers;
}

interface Config {
  databaseUrl: string;
  slug: string;
  signInUrl: string;
}

/**
 * Stage 1. Names a broken variable, never its value. `BETTER_AUTH_URL` may be unset (the
 * success message then says `/sign-in`), but a set one must be a URL, as the app requires.
 */
function readConfig(env: Record<string, string | undefined>): Config {
  const problems: string[] = [];
  const databaseUrl = databaseUrlSchema.safeParse(env.DATABASE_URL);
  if (!databaseUrl.success) problems.push("DATABASE_URL is missing or not a PostgreSQL URL");
  const slug = orgSlugSchema.safeParse(env.OPEN_MEMBERS_ORG_SLUG);
  if (!slug.success) {
    problems.push("OPEN_MEMBERS_ORG_SLUG is missing or not a lowercase kebab-case slug");
  }
  const authUrl =
    env.BETTER_AUTH_URL === undefined ? undefined : authUrlSchema.safeParse(env.BETTER_AUTH_URL);
  if (authUrl?.success === false) problems.push("BETTER_AUTH_URL is not a URL");
  if (!databaseUrl.success || !slug.success || authUrl?.success === false) {
    throw new Stop(
      EXIT.invalid,
      `setup.invalid_environment: ${problems.join("; ")}. See .env.example.`,
    );
  }
  const base = authUrl?.data.replace(/\/+$/, "") ?? "";
  return { databaseUrl: databaseUrl.data, slug: slug.data, signInUrl: `${base}/sign-in` };
}

const PROMPTS = {
  "org-name": "Organization name: ",
  currency: `Currency [${DEFAULT_CURRENCY}]: `,
  "monthly-rate": "Monthly Rate, such as 10 or 10,50: ",
  "first-name": "First Operator's first name: ",
  "last-name": "First Operator's last name: ",
  email: "First Operator's email, used to sign in: ",
} as const satisfies Record<TextOption, string>;

/** Asks until the answer passes; a refused answer is asked again with the reason. */
async function ask<T>(
  input: TerminalInput,
  io: SetupCliIo,
  option: TextOption,
  parse: (text: string) => Parse<T>,
): Promise<T> {
  for (;;) {
    const parsed = parse(await input.question(PROMPTS[option]));
    if (parsed.ok) return parsed.value;
    io.stdout.write(`${parsed.message}\n`);
  }
}

async function askPassword(input: TerminalInput, io: SetupCliIo): Promise<string> {
  for (;;) {
    const password = await input.hidden("Password (not shown): ");
    const problems = newPasswordProblems(password);
    if (problems.length > 0) {
      io.stdout.write(`${passwordMessage(problems)}\n`);
      continue;
    }
    if ((await input.hidden("Repeat the password: ")) === password) return password;
    io.stdout.write("The two entries differ. Enter the password again.\n");
  }
}

/** `--password-stdin`: all of stdin minus one trailing line break, checked by the policy. */
async function passwordFromStdin(input: TerminalInput): Promise<string> {
  const password = (await input.readAll()).replace(/\r?\n$/, "");
  if (password.length === 0) {
    throw new Stop(EXIT.invalid, "setup.invalid_input: password: stdin held no password.");
  }
  const problems = newPasswordProblems(password);
  if (problems.length > 0) {
    throw new Stop(EXIT.invalid, `setup.invalid_input: password: ${passwordMessage(problems)}`);
  }
  return password;
}

const REQUIRED: readonly TextOption[] = [
  "org-name",
  "currency",
  "monthly-rate",
  "first-name",
  "last-name",
  "email",
];

/**
 * Stage 3. Without a terminal, or with `--password-stdin` (stdin then holds the password),
 * every missing answer is listed and nothing is asked (E9).
 */
async function collect(
  io: SetupCliIo,
  input: TerminalInput,
  given: Given,
  answers: Answers,
  interactive: boolean,
  slug: string,
): Promise<SetupInput> {
  if (!interactive) {
    const missing: string[] = REQUIRED.filter((option) => given[option] === undefined).map(
      (option) => `--${option}`,
    );
    if (!given.passwordStdin) missing.push("--password-stdin");
    if (missing.length > 0) {
      throw new Stop(
        EXIT.invalid,
        `setup.missing_input: ${missing.join(", ")}\n` +
          "Without a terminal, give every answer as a parameter and pipe the password to " +
          "--password-stdin. See `npm run setup -- --help`.",
      );
    }
    // Refused before reading: a terminal would echo the password typed into it.
    if (given.passwordStdin && io.stdin.isTTY) {
      throw new Stop(EXIT.invalid, "setup.invalid_input: --password-stdin needs piped input");
    }
  }

  const organizationName =
    answers.organizationName ?? (await ask(input, io, "org-name", READ["org-name"]));
  const currency =
    answers.currency ??
    (await ask(input, io, "currency", (t) =>
      READ.currency(t.trim() === "" ? DEFAULT_CURRENCY : t),
    ));
  let rate = answers.rate;
  if (given["monthly-rate"] !== undefined) {
    // Read again in the currency now known; with the default currency this changes nothing.
    const parsed = READ["monthly-rate"](currency)(given["monthly-rate"]);
    if (!parsed.ok) {
      throw new Stop(EXIT.invalid, `setup.invalid_input: --monthly-rate: ${parsed.message}`);
    }
    rate = parsed.value;
  }
  rate ??= await ask(input, io, "monthly-rate", READ["monthly-rate"](currency));
  const firstName = answers.firstName ?? (await ask(input, io, "first-name", READ["first-name"]));
  const lastName = answers.lastName ?? (await ask(input, io, "last-name", READ["last-name"]));
  const email = answers.email ?? (await ask(input, io, "email", READ.email));
  const password = given.passwordStdin
    ? await passwordFromStdin(input)
    : await askPassword(input, io);

  return { slug, organizationName, currency, rate, firstName, lastName, email, password };
}

/** Stage 4: what will be created, never the password. */
function summary(setup: SetupInput): string {
  const money = (amount: Money) => formatMoney(amount, setup.currency);
  return [
    "",
    "Setup will create:",
    `  Organization  ${setup.organizationName} (slug ${setup.slug}, currency ${setup.currency})`,
    `  Rate          ${money(setup.rate.monthlyMinor)} a month, ${money(setup.rate.yearlyMinor)} a year, for every dues year`,
    `  Operator      ${setup.firstName} ${setup.lastName}, ${setup.email}, not a Member`,
    "",
  ].join("\n");
}

/** Runs the command and returns its exit code. */
export async function runSetupCli(io: SetupCliIo): Promise<number> {
  const input = new TerminalInput(io.stdin, io.stdout);
  const interrupt = () => input.interrupt();
  let database: SetupDatabase | undefined;
  try {
    const given = parseParameters(io.argv);
    if (given.help) {
      io.stdout.write(HELP);
      return EXIT.ok;
    }
    const answers = checkGiven(given);

    const config = readConfig(io.loadEnv());

    database = io.openDatabase(config.databaseUrl);
    try {
      await database.check(io.migrationNames());
    } catch (error) {
      if (error instanceof SetupRefusedError) {
        throw new Stop(EXIT.refused, refusalMessage(error.refusal));
      }
      throw new Stop(EXIT.refused, `setup.database_unavailable: ${errorSummary(error)}`);
    }

    const interactive = Boolean(io.stdin.isTTY && io.stdout.isTTY) && !given.passwordStdin;
    io.signals.on("SIGINT", interrupt);
    const setup = await collect(io, input, given, answers, interactive, config.slug);

    if (interactive && !given.yes) {
      io.stdout.write(summary(setup));
      const answer = (await input.question("Create? [y/N] ")).trim().toLowerCase();
      if (answer !== "y" && answer !== "yes") {
        throw new Stop(EXIT.refused, "setup.cancelled: nothing was created.");
      }
    }
    io.signals.off("SIGINT", interrupt);

    try {
      await database.write(setup, io.now());
    } catch (error) {
      if (error instanceof SetupRefusedError) {
        throw new Stop(EXIT.refused, refusalMessage(error.refusal));
      }
      throw new Stop(
        EXIT.refused,
        `setup.failed: ${errorSummary(error)}. Nothing was written; check the database and run setup again.`,
      );
    }
    io.stdout.write(
      `Open Members is set up for "${config.slug}". Sign in at ${config.signInUrl}.\n`,
    );
    return EXIT.ok;
  } catch (error) {
    if (error instanceof Stop) {
      io.stderr.write(`${error.text}\n`);
      return error.exitCode;
    }
    if (error instanceof PromptAbortedError) {
      io.stderr.write("setup.aborted: nothing was created.\n");
      return EXIT.aborted;
    }
    throw error;
  } finally {
    io.signals.off("SIGINT", interrupt);
    input.close();
    await database?.close();
  }
}
