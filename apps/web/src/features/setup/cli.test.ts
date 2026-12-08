import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import type { Money } from "@open-members/core";
import { describe, expect, it, vi } from "vitest";
import { HELP } from "./messages";
import { runSetupCli, type SetupCliIo, type SetupDatabase } from "./cli";
import { SetupRefusedError } from "./run-setup";
import type { SetupInput } from "./schemas";

const PASSWORD = "Kaczka-Gumowa-2026!";
const ENV = {
  DATABASE_URL: "postgresql://user:db-secret@localhost:5432/db",
  OPEN_MEMBERS_ORG_SLUG: "klub-testowy",
  BETTER_AUTH_URL: "http://localhost:3000/",
};
const ALL_PARAMETERS = [
  "--org-name",
  "Klub Testowy",
  "--currency",
  "pln",
  "--monthly-rate",
  "10",
  "--first-name",
  "Ola",
  "--last-name",
  "Zając",
  "--email",
  "Ola@Example.org",
];

interface HarnessOptions {
  argv?: readonly string[];
  stdinTTY?: boolean;
  stdoutTTY?: boolean;
  env?: Record<string, string | undefined>;
  check?: SetupDatabase["check"];
  write?: SetupDatabase["write"];
}

function harness(options: HarnessOptions = {}) {
  const stdin = Object.assign(new PassThrough(), {
    isTTY: options.stdinTTY ?? true,
    setRawMode: vi.fn(),
  });
  const out: string[] = [];
  const err: string[] = [];
  const written: SetupInput[] = [];
  const database = {
    check: vi.fn(options.check ?? (async () => undefined)),
    write: vi.fn(
      options.write ??
        (async (input: SetupInput) => {
          written.push(input);
        }),
    ),
    close: vi.fn(async () => undefined),
  };
  const factories = {
    loadEnv: vi.fn(() => options.env ?? ENV),
    openDatabase: vi.fn(() => database),
    migrationNames: vi.fn(() => ["20261123_a"]),
  };
  const signals = new EventEmitter();
  const io: SetupCliIo = {
    argv: options.argv ?? [],
    stdin,
    stdout: { write: (text: string) => out.push(text), isTTY: options.stdoutTTY ?? true },
    stderr: { write: (text: string) => err.push(text) },
    now: () => new Date("2026-12-08T10:00:00Z"),
    signals,
    ...factories,
  };
  return {
    io,
    signals,
    stdin,
    database,
    factories,
    written,
    output: () => out.join(""),
    errors: () => err.join(""),
    all: () => out.join("") + err.join(""),
    type: (text: string) => stdin.write(text),
    run: () => runSetupCli(io),
  };
}

/** Every answer typed at the prompts, the password twice with Enter as "\r", then "y". */
const TYPED_ANSWERS = `Klub Testowy\n\n10\nOla\nZając\nOla@Example.org\n${PASSWORD}\r${PASSWORD}\ry\n`;

const EXPECTED: SetupInput = {
  slug: "klub-testowy",
  organizationName: "Klub Testowy",
  currency: "PLN" as SetupInput["currency"],
  rate: { monthlyMinor: 1_000 as Money, yearlyMinor: 12_000 as Money },
  firstName: "Ola",
  lastName: "Zając",
  email: "ola@example.org",
  password: PASSWORD,
};

describe("stage 0: parameters", () => {
  it("prints the help and exits 0 without the environment or the database", async () => {
    const run = harness({ argv: ["--help"], env: { DATABASE_URL: "nope" } });

    await expect(run.run()).resolves.toBe(0);

    expect(run.output()).toBe(HELP);
    expect(HELP).toContain("--password-stdin");
    expect(run.factories.loadEnv).not.toHaveBeenCalled();
    expect(run.factories.openDatabase).not.toHaveBeenCalled();
    expect(run.factories.migrationNames).not.toHaveBeenCalled();
  });

  it.each([
    [["--password", "Sekret-2026"]],
    [["--password=Sekret-2026"]],
    [["Sekret-2026"]],
    [["--Sekret-2026"]],
    [["-Sekret-2026"]],
  ])("refuses %j without echoing any of it", async (argv) => {
    const run = harness({ argv });

    await expect(run.run()).resolves.toBe(2);

    expect(run.errors()).toMatch(
      /^setup\.invalid_input: an (unknown parameter|unexpected argument)/,
    );
    for (const part of ["password", "ekret", "2026", "--S", "--e"]) {
      expect(run.all()).not.toContain(part);
    }
    expect(run.factories.loadEnv).not.toHaveBeenCalled();
  });

  it("says once that a parameter is unknown, however many are", async () => {
    const run = harness({ argv: ["--imie", "Ola", "-xyz"] });

    await expect(run.run()).resolves.toBe(2);
    expect(run.errors()).toBe(
      "setup.invalid_input: an unknown parameter; see `npm run setup -- --help`; " +
        "an unexpected argument; every answer is a named parameter\n",
    );
  });

  it("refuses a parameter without its value", async () => {
    const run = harness({ argv: ["--email", "--yes"] });

    await expect(run.run()).resolves.toBe(2);
    expect(run.errors()).toContain("--email needs a value");
  });

  it("refuses an invalid given value before anything else, naming the rule only", async () => {
    const run = harness({ argv: ["--monthly-rate", "10,505", "--email", "ola@"] });

    await expect(run.run()).resolves.toBe(2);

    expect(run.errors()).toContain("--monthly-rate: The amount has too many decimal places.");
    expect(run.errors()).toContain("--email: Enter a valid email address.");
    expect(run.errors()).not.toContain("10,505");
    expect(run.factories.loadEnv).not.toHaveBeenCalled();
  });
});

describe("stage 1: environment", () => {
  it("names the broken variables, never their values, and connects to nothing", async () => {
    const run = harness({
      env: { DATABASE_URL: "mysql://user:db-secret@host/db", OPEN_MEMBERS_ORG_SLUG: "Zły Slug" },
    });

    await expect(run.run()).resolves.toBe(2);

    expect(run.errors()).toContain("setup.invalid_environment: DATABASE_URL");
    expect(run.errors()).toContain("OPEN_MEMBERS_ORG_SLUG");
    expect(run.errors()).not.toContain("db-secret");
    expect(run.errors()).not.toContain("Zły Slug");
    expect(run.factories.openDatabase).not.toHaveBeenCalled();
  });

  it("refuses a BETTER_AUTH_URL that is set but not a URL, as the app does", async () => {
    const run = harness({ env: { ...ENV, BETTER_AUTH_URL: "klub testowy" } });

    await expect(run.run()).resolves.toBe(2);

    expect(run.errors()).toBe(
      "setup.invalid_environment: BETTER_AUTH_URL is not a URL. See .env.example.\n",
    );
    expect(run.factories.openDatabase).not.toHaveBeenCalled();
  });
});

describe("stage 2: database", () => {
  it("refuses a database in use before asking anything", async () => {
    const run = harness({
      check: async () => {
        throw new SetupRefusedError({ code: "setup.already_set_up", found: "organization" });
      },
    });

    await expect(run.run()).resolves.toBe(1);

    expect(run.errors()).toMatch(/^setup\.already_set_up: organization\n/);
    expect(run.output()).toBe("");
    expect(run.database.close).toHaveBeenCalled();
  });

  it("tells the person to migrate", async () => {
    const run = harness({
      check: async () => {
        throw new SetupRefusedError({ code: "setup.not_migrated" });
      },
    });

    await expect(run.run()).resolves.toBe(1);
    expect(run.errors()).toContain("npm run db:migrate:deploy");
  });

  it("reports an unreachable database by the error's name and code only", async () => {
    const run = harness({
      check: async () => {
        throw Object.assign(new Error("connect to user:db-secret failed"), {
          name: "DriverAdapterError",
          code: "ECONNREFUSED",
        });
      },
    });

    await expect(run.run()).resolves.toBe(1);

    expect(run.errors()).toBe("setup.database_unavailable: DriverAdapterError ECONNREFUSED\n");
    expect(run.factories.migrationNames).toHaveBeenCalled();
  });
});

describe("stage 3 without a terminal", () => {
  it("lists the missing parameters after the database check, exits 2 and writes nothing", async () => {
    const without = ALL_PARAMETERS.slice(0, -2);
    const run = harness({ argv: without, stdinTTY: false, stdoutTTY: false });

    await expect(run.run()).resolves.toBe(2);

    expect(run.errors()).toMatch(/^setup\.missing_input: --email, --password-stdin\n/);
    expect(run.database.check).toHaveBeenCalled();
    expect(run.database.write).not.toHaveBeenCalled();
  });

  it("is not a terminal unless stdin and stdout both are", async () => {
    const run = harness({ argv: [], stdinTTY: true, stdoutTTY: false });

    await expect(run.run()).resolves.toBe(2);
    expect(run.errors()).toContain("setup.missing_input: --org-name, --currency");
    expect(run.output()).toBe("");
  });

  it("lists the missing parameters with --password-stdin, even on a terminal (E9)", async () => {
    const run = harness({ argv: ["--password-stdin", "--email", "ola@example.org"] });

    await expect(run.run()).resolves.toBe(2);

    expect(run.errors()).toMatch(
      /^setup\.missing_input: --org-name, --currency, --monthly-rate, --first-name, --last-name\n/,
    );
    expect(run.output()).toBe("");
    expect(run.stdin.setRawMode).not.toHaveBeenCalled();
  });

  it("refuses --password-stdin from a terminal before reading the password", async () => {
    const run = harness({ argv: [...ALL_PARAMETERS, "--password-stdin"], stdinTTY: true });

    await expect(run.run()).resolves.toBe(2);

    expect(run.errors()).toBe("setup.invalid_input: --password-stdin needs piped input\n");
    expect(run.stdin.listenerCount("data")).toBe(0);
    expect(run.stdin.setRawMode).not.toHaveBeenCalled();
    expect(run.database.write).not.toHaveBeenCalled();
  });

  it("asks nothing with --password-stdin, even with a terminal on stdout", async () => {
    const run = harness({ argv: ["--password-stdin"], stdinTTY: false, stdoutTTY: true });
    run.stdin.end(`${PASSWORD}\n`);

    await expect(run.run()).resolves.toBe(2);
    expect(run.errors()).toContain("setup.missing_input: --org-name");
    expect(run.output()).toBe("");
  });

  it.each([
    ["\n", PASSWORD],
    ["\r\n", PASSWORD],
    ["", PASSWORD],
    ["\n\n", `${PASSWORD}\n`],
  ])(
    "creates everything from parameters and stdin ending in %j, silently",
    async (ending, read) => {
      const run = harness({
        argv: [...ALL_PARAMETERS, "--password-stdin"],
        stdinTTY: false,
        stdoutTTY: false,
      });
      run.stdin.end(`${PASSWORD}${ending}`);

      const code = await run.run();

      if (read === PASSWORD) {
        expect(code).toBe(0);
        expect(run.written).toEqual([EXPECTED]);
        expect(run.output()).toBe(
          'Open Members is set up for "klub-testowy". Sign in at http://localhost:3000/sign-in.\n',
        );
        for (const value of ["Klub Testowy", "Ola", "Zając", "ola@example.org", PASSWORD, "120"]) {
          expect(run.all()).not.toContain(value);
        }
        expect(run.stdin.setRawMode).not.toHaveBeenCalled();
      } else {
        // Only one line break is removed; the second is a control character the policy refuses.
        expect(code).toBe(2);
        expect(run.errors()).toContain("setup.invalid_input: password: ");
      }
    },
  );

  it.each([
    ["", "stdin held no password"],
    ["kaczka123\n", "needs at least 16 characters, an uppercase letter and a special character"],
  ])("refuses the piped password %j with exit 2", async (piped, message) => {
    const run = harness({
      argv: [...ALL_PARAMETERS, "--password-stdin"],
      stdinTTY: false,
      stdoutTTY: false,
    });
    run.stdin.end(piped);

    await expect(run.run()).resolves.toBe(2);
    expect(run.errors()).toContain(message);
    expect(run.database.write).not.toHaveBeenCalled();
  });

  it("prints only /sign-in when BETTER_AUTH_URL is unset", async () => {
    const run = harness({
      argv: [...ALL_PARAMETERS, "--password-stdin"],
      stdinTTY: false,
      env: { DATABASE_URL: ENV.DATABASE_URL, OPEN_MEMBERS_ORG_SLUG: "klub-testowy" },
    });
    run.stdin.end(PASSWORD);

    await expect(run.run()).resolves.toBe(0);
    expect(run.output()).toContain("Sign in at /sign-in.");
  });
});

describe("stage 3 at a terminal", () => {
  it("asks for each answer, hides the password and confirms", async () => {
    const run = harness();
    run.type(TYPED_ANSWERS);

    await expect(run.run()).resolves.toBe(0);

    expect(run.written).toEqual([EXPECTED]);
    const output = run.output();
    for (const prompt of [
      "Organization name: ",
      "Currency [PLN]: ",
      "Monthly Rate",
      "first name: ",
      "last name: ",
      "email, used to sign in: ",
      "Password (not shown): ",
      "Repeat the password: ",
      "Create? [y/N] ",
    ]) {
      expect(output).toContain(prompt);
    }
    expect(output).toMatch(/10,00\s?zł a month, 120,00\s?zł a year/);
    expect(output).toContain("Ola Zając, ola@example.org, not a Member");
    expect(output).toContain('Open Members is set up for "klub-testowy".');
    expect(run.all()).not.toContain(PASSWORD);
    expect(run.all()).not.toContain("Kaczka");
    expect(run.stdin.setRawMode.mock.calls).toEqual([[true], [false], [true], [false]]);
  });

  it("asks a refused answer again with the reason", async () => {
    const run = harness();
    run.type(TYPED_ANSWERS.replace("\n10\n", "\n10,505\n10\n"));

    await expect(run.run()).resolves.toBe(0);

    expect(run.output()).toContain("The amount has too many decimal places.\nMonthly Rate");
    expect(run.written[0]?.rate).toEqual({ monthlyMinor: 1_000, yearlyMinor: 12_000 });
  });

  it("names every rule a typed password breaks and asks again", async () => {
    const run = harness();
    run.type(TYPED_ANSWERS.replace(`${PASSWORD}\r`, `kaczka123\r${PASSWORD}\r`));

    await expect(run.run()).resolves.toBe(0);

    expect(run.output()).toContain(
      "The password needs at least 16 characters, an uppercase letter and a special character",
    );
    expect(run.all()).not.toContain("kaczka123");
  });

  it("asks for both entries again when they differ", async () => {
    const run = harness();
    run.type(
      TYPED_ANSWERS.replace(`${PASSWORD}\r`, `${PASSWORD}\rKaczka-Gumowa-2027!\r${PASSWORD}\r`),
    );

    await expect(run.run()).resolves.toBe(0);

    expect(run.output()).toContain("The two entries differ.");
    expect(run.output().match(/Password \(not shown\): /g)).toHaveLength(2);
    expect(run.written[0]?.password).toBe(PASSWORD);
  });

  it("skips the prompts of the given parameters", async () => {
    const run = harness({ argv: ALL_PARAMETERS });
    run.type(`${PASSWORD}\r${PASSWORD}\ry\n`);

    await expect(run.run()).resolves.toBe(0);

    expect(run.output()).not.toContain("Organization name: ");
    expect(run.output()).not.toContain("Currency [PLN]: ");
    expect(run.written).toEqual([EXPECTED]);
  });

  it("skips the confirmation with --yes", async () => {
    const run = harness({ argv: [...ALL_PARAMETERS, "--yes"] });
    run.type(`${PASSWORD}\r${PASSWORD}\r`);

    await expect(run.run()).resolves.toBe(0);

    expect(run.output()).not.toContain("Create?");
    expect(run.written).toEqual([EXPECTED]);
  });

  it.each(["n\n", "\n", "tak\n"])("cancels on %j and writes nothing", async (answer) => {
    const run = harness({ argv: ALL_PARAMETERS });
    run.type(`${PASSWORD}\r${PASSWORD}\r`);
    // Typed once the question shows, as at a real terminal: raw mode sent "\r" alone.
    const write = run.io.stdout.write.bind(run.io.stdout);
    run.io.stdout.write = (text: string) => {
      if (text === "Create? [y/N] ") run.type(answer);
      return write(text);
    };

    await expect(run.run()).resolves.toBe(1);

    expect(run.errors()).toBe("setup.cancelled: nothing was created.\n");
    expect(run.database.write).not.toHaveBeenCalled();
  });

  it("restores the terminal and exits 130 on Ctrl+C at the password", async () => {
    const run = harness({ argv: ALL_PARAMETERS });
    run.type("Kacz\u0003");

    await expect(run.run()).resolves.toBe(130);

    expect(run.stdin.setRawMode.mock.calls).toEqual([[true], [false]]);
    expect(run.database.write).not.toHaveBeenCalled();
    expect(run.database.close).toHaveBeenCalled();
    expect(run.all()).not.toContain("Kacz");
  });

  it("exits 130 on Ctrl+C (SIGINT) at an echoed prompt and stops listening", async () => {
    const run = harness();
    const write = run.io.stdout.write.bind(run.io.stdout);
    run.io.stdout.write = (text: string) => {
      if (text === "Organization name: ") queueMicrotask(() => run.signals.emit("SIGINT"));
      return write(text);
    };

    await expect(run.run()).resolves.toBe(130);

    expect(run.errors()).toBe("setup.aborted: nothing was created.\n");
    expect(run.database.write).not.toHaveBeenCalled();
    expect(run.database.close).toHaveBeenCalled();
    expect(run.signals.listenerCount("SIGINT")).toBe(0);
  });

  it("listens for SIGINT only while it asks, so Ctrl+C still ends the check and the write", async () => {
    const listening: Record<string, number> = {};
    const run = harness({
      check: async () => {
        listening.check = run.signals.listenerCount("SIGINT");
      },
      write: async () => {
        listening.write = run.signals.listenerCount("SIGINT");
      },
    });
    const write = run.io.stdout.write.bind(run.io.stdout);
    run.io.stdout.write = (text: string) => {
      if (text === "Organization name: ") listening.prompt = run.signals.listenerCount("SIGINT");
      return write(text);
    };
    run.type(TYPED_ANSWERS);

    await expect(run.run()).resolves.toBe(0);

    expect(listening).toEqual({ check: 0, prompt: 1, write: 0 });
  });

  it("stops listening for SIGINT after a run without prompts", async () => {
    const run = harness({ argv: ["--help"] });

    await run.run();

    expect(run.signals.listenerCount("SIGINT")).toBe(0);
  });

  it("exits 130 when stdin ends at a prompt (Ctrl+D)", async () => {
    const run = harness();
    run.stdin.end("Klub Testowy\n");

    await expect(run.run()).resolves.toBe(130);
    expect(run.database.write).not.toHaveBeenCalled();
  });

  it("exits 130 when stdin ends after y but before Enter at the confirmation (E7)", async () => {
    const run = harness({ argv: ALL_PARAMETERS });
    run.type(`${PASSWORD}\r${PASSWORD}\r`);
    const write = run.io.stdout.write.bind(run.io.stdout);
    run.io.stdout.write = (text: string) => {
      if (text === "Create? [y/N] ") run.stdin.end("y");
      return write(text);
    };

    await expect(run.run()).resolves.toBe(130);

    expect(run.errors()).toBe("setup.aborted: nothing was created.\n");
    expect(run.database.write).not.toHaveBeenCalled();
  });
});

describe("stage 5: write", () => {
  it("reports a run that lost the race", async () => {
    const run = harness({
      argv: [...ALL_PARAMETERS, "--password-stdin"],
      stdinTTY: false,
      write: async () => {
        throw new SetupRefusedError({ code: "setup.already_set_up", found: "organization" });
      },
    });
    run.stdin.end(PASSWORD);

    await expect(run.run()).resolves.toBe(1);
    expect(run.errors()).toMatch(/^setup\.already_set_up: organization/);
  });

  it("reports a failed write by name and code, never the message", async () => {
    const run = harness({
      argv: [...ALL_PARAMETERS, "--password-stdin"],
      stdinTTY: false,
      write: async () => {
        throw Object.assign(new Error("Key (email)=(ola@example.org) exists"), {
          name: "PrismaClientKnownRequestError",
          code: "P2002",
        });
      },
    });
    run.stdin.end(PASSWORD);

    await expect(run.run()).resolves.toBe(1);
    expect(run.errors()).toContain("setup.failed: PrismaClientKnownRequestError P2002.");
    expect(run.errors()).not.toContain("ola@example.org");
  });

  it("drops a name or code that could carry a value", async () => {
    const run = harness({
      argv: [...ALL_PARAMETERS, "--password-stdin"],
      stdinTTY: false,
      write: async () => {
        throw Object.assign(new Error("failed"), {
          name: "Error for ola@example.org",
          code: "ola@example.org",
        });
      },
    });
    run.stdin.end(PASSWORD);

    await expect(run.run()).resolves.toBe(1);
    expect(run.errors()).toMatch(/^setup\.failed: unknown\. /);
  });
});
