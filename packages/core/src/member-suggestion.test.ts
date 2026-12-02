import { describe, expect, it } from "vitest";
import { calendarDateFromIso } from "./calendar-date.ts";
import { currencyFromCode, type CurrencyCode } from "./currency.ts";
import { duesLedger, type Allocation, type DuesLedger } from "./dues-ledger.ts";
import { duesYearFromNumber, type DuesYear } from "./dues-year.ts";
import { memberId, organizationId, transferId, type MemberId } from "./ids.ts";
import {
  normalizeNameText,
  suggestSettlement,
  type SettledSender,
  type SuggestionMember,
  type SuggestionReason,
} from "./member-suggestion.ts";
import { moneyFromMinorUnits, type Money } from "./money.ts";
import { rateSchedule } from "./rate-schedule.ts";

// Synthetic values only (engineering standards, principle 5). The roster follows the demo
// club's anchors (apps/web/prisma/demo-data.ts), so the spec's demo table reads as written.
describe("normalizeNameText", () => {
  it.each<[string, string, string]>([
    ["drops Polish diacritics", "Wiśniewski Kuba", "wisniewski kuba"],
    ["maps ł and Ł, which NFD keeps whole", "Michalski Łukasz", "michalski lukasz"],
    ["folds every Polish letter", "ĄĆĘŁŃÓŚŹŻ ąćęłńóśźż", "acelnoszz acelnoszz"],
    ["ignores case", "ZOFIA KAMIŃSKA", "zofia kaminska"],
    ["drops a decomposed accent too", "Kamińska", "kaminska"],
    ["turns a run of non-letters into one space", "Nowak Ewa (#0001)", "nowak ewa"],
    ["treats a dot after an initial as a separator", "Z. Kamińska", "z kaminska"],
    ["collapses and trims whitespace", "  Nowak \t  Ewa \n", "nowak ewa"],
    ["keeps a hyphenated surname as two words", "Nowak-Jeziorańska", "nowak jezioranska"],
    ["returns an empty string for no letters", " 0001 – #", ""],
  ])("%s", (_name, text, expected) => {
    expect(normalizeNameText(text)).toBe(expected);
  });

  it("matches a bank's diacritic-free capitals to the Member's name", () => {
    expect(normalizeNameText("ZOFIA KAMINSKA")).toBe(normalizeNameText("Zofia Kamińska"));
  });
});

const unwrap = <T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T => {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
};

const PLN = unwrap(currencyFromCode("PLN"));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const year = (value: number): DuesYear => unwrap(duesYearFromNumber(value));
const SCHEDULE = unwrap(
  rateSchedule([
    { validFrom: unwrap(calendarDateFromIso("2020-01-01")), rate: money(12_000), currency: PLN },
  ]),
);
/** A November 2026 Transfer's last allocatable year. */
const LAST_YEAR = year(2036);

/** One Member: first name, last name, dues start and `[year, amount]` paid. */
type RosterEntry = readonly [string, string, string, readonly (readonly [number, number])[]];

const paidYears = (from: number, to: number): [number, number][] =>
  Array.from({ length: to - from + 1 }, (_, index) => [from + index, 12_000]);

/** The demo club's anchors and a few others, in the picker's order (by label). */
const DEMO: readonly RosterEntry[] = [
  ["Halina", "Jasińska", "2022-01-05", paidYears(2022, 2027)],
  ["Zofia", "Kamińska", "2023-01-05", [...paidYears(2023, 2025), [2026, 6_000]]],
  ["Maria", "Kowalska", "2024-01-08", paidYears(2024, 2025)],
  ["Jan", "Kowalski", "2024-01-08", paidYears(2024, 2025)],
  ["Anna", "Krawczyk", "2025-01-07", paidYears(2025, 2025)],
  ["Marek", "Lewandowski", "2021-01-04", paidYears(2021, 2025)],
  ["Łukasz", "Michalski", "2025-01-03", paidYears(2025, 2025)],
  ["Ewa", "Nowak", "2026-01-10", []],
  ["Kuba", "Wiśniewski", "2026-02-01", []],
  ["Tomasz", "Wiśniewski", "2021-01-09", paidYears(2021, 2026)],
  ["Tadeusz", "Zawadzki", "2024-01-07", paidYears(2024, 2027)],
  ["Piotr", "Zieliński", "2022-01-07", [...paidYears(2022, 2023), ...paidYears(2025, 2025)]],
];

const idOf = (entry: RosterEntry): MemberId => memberId(`${entry[1]} ${entry[0]}`);

interface Club {
  members: SuggestionMember[];
  ledger(id: MemberId): DuesLedger | null;
  id(name: string): MemberId;
}

function club(roster: readonly RosterEntry[]): Club {
  const ledgers = new Map<MemberId, DuesLedger>();
  for (const entry of roster) {
    const id = idOf(entry);
    ledgers.set(
      id,
      unwrap(
        duesLedger(
          {
            memberId: id,
            organizationId: organizationId("org-a"),
            duesStartDate: unwrap(calendarDateFromIso(entry[2])),
            allocations: entry[3].map(([duesYear, amount]): Allocation => ({
              transferId: transferId("earlier"),
              memberId: id,
              duesYear: year(duesYear),
              amount: money(amount),
              currency: PLN,
              rate: money(12_000),
            })),
          },
          SCHEDULE,
        ),
      ),
    );
  }
  return {
    members: roster.map((entry) => ({ id: idOf(entry), firstName: entry[0], lastName: entry[1] })),
    ledger: (id) => ledgers.get(id) ?? null,
    id: (name) => {
      if (!roster.some((entry) => idOf(entry) === name)) throw new Error(`${name} is not a Member`);
      return memberId(name);
    },
  };
}

const DEMO_CLUB = club(DEMO);

function reasonText(reason: SuggestionReason): string {
  switch (reason.code) {
    case "sender_history":
      return `history ${reason.count}`;
    case "surname_only":
      return `surname in ${reason.field}`;
    case "name_in_title":
    case "name_in_sender":
    case "ambiguous":
      return reason.code;
  }
}

/** Earlier settled Transfers as `[Sender, Member names]`. */
type History = readonly (readonly [string, readonly string[]])[];

interface Case {
  title: string;
  sender: string;
  amount: number;
  currency?: CurrencyCode;
  history?: History;
  roster?: Club;
}

/** The suggestion in words: its outcome, the filled rows and the candidates with reasons. */
function suggest({
  title,
  sender,
  amount,
  currency = PLN,
  history = [],
  roster = DEMO_CLUB,
}: Case) {
  const settled: SettledSender[] = history.map(([from, names]) => ({
    sender: from,
    memberIds: names.map((name) => roster.id(name)),
  }));
  const result = suggestSettlement(
    { title, sender, amount: money(amount), currency },
    roster.members,
    settled,
    { currency: PLN, ledger: roster.ledger },
    LAST_YEAR,
  );
  return {
    outcome: result.outcome,
    fill:
      result.fill?.flatMap((entry) =>
        entry.rows.map((row) => `${entry.memberId} ${row.year} – ${row.amount}`),
      ) ?? null,
    candidates: result.candidates.map(
      (candidate) => `${candidate.memberId}: ${candidate.reasons.map(reasonText).join(", ")}`,
    ),
  };
}

/** The demo bank export with the club's Sender history (demo-data.ts). */
const times = (count: number, sender: string, names: readonly string[]): History =>
  Array.from({ length: count }, () => [sender, names] as const);
const DEMO_HISTORY: History = [
  ...times(5, "MAREK LEWANDOWSKI", ["Lewandowski Marek"]),
  ...times(4, "ZOFIA KAMIŃSKA", ["Kamińska Zofia"]),
  ...times(3, "PIOTR ZIELIŃSKI", ["Zieliński Piotr"]),
  ...times(2, "JAN KOWALSKI", ["Kowalski Jan", "Kowalska Maria"]),
  ...times(6, "TOMASZ WIŚNIEWSKI", ["Wiśniewski Tomasz"]),
];

describe("suggestSettlement on the demo export (spec, Architecture › Core)", () => {
  it.each<[string, Case, string[] | null]>([
    [
      "240 zł Ewa Nowak i Kuba W.",
      {
        title: "Składka 2026 Ewa Nowak i Kuba Wiśniewski",
        sender: "ANNA NOWAK",
        amount: 24_000,
      },
      ["Nowak Ewa 2026 – 12000", "Wiśniewski Kuba 2026 – 12000"],
    ],
    [
      "120 zł M. Lewandowski",
      { title: "Składka 2026 M. Lewandowski", sender: "MAREK LEWANDOWSKI", amount: 12_000 },
      ["Lewandowski Marek 2026 – 12000"],
    ],
    [
      "60 zł Z. Kamińska",
      { title: "Składka 2026 Z. Kamińska, wpłata 2 z 2", sender: "ZOFIA KAMIŃSKA", amount: 6_000 },
      ["Kamińska Zofia 2026 – 6000"],
    ],
    [
      "240 zł P. Zieliński, over two owing years that are not adjacent",
      { title: "Składki zaległe P. Zieliński", sender: "PIOTR ZIELIŃSKI", amount: 24_000 },
      ["Zieliński Piotr 2024 – 12000", "Zieliński Piotr 2026 – 12000"],
    ],
    [
      "240 zł Jan i Maria Kowalscy",
      { title: "Składka 2026 Jan i Maria Kowalscy", sender: "JAN KOWALSKI", amount: 24_000 },
      ["Kowalski Jan 2026 – 12000", "Kowalska Maria 2026 – 12000"],
    ],
    [
      "120 zł T. Wiśniewski",
      { title: "Składka 2027 T. Wiśniewski", sender: "TOMASZ WIŚNIEWSKI", amount: 12_000 },
      ["Wiśniewski Tomasz 2027 – 12000"],
    ],
  ])("fills %s", (_name, transfer, expected) => {
    const result = suggest({ ...transfer, history: DEMO_HISTORY });
    expect(result.outcome).toBe("filled");
    expect(result.fill).toEqual(expected);
  });

  it("suggests nobody for the 50 zł donation from Fundacja Kaczy Staw", () => {
    expect(
      suggest({
        title: "Darowizna na działalność statutową",
        sender: "FUNDACJA KACZY STAW",
        amount: 5_000,
        history: DEMO_HISTORY,
      }),
    ).toEqual({ outcome: "none", fill: null, candidates: [] });
  });

  it("gives the scene's reasons: Ewa and Kuba named, Tomasz by surname only", () => {
    expect(
      suggest({
        title: "Składka 2026 Ewa Nowak i Kuba Wiśniewski",
        sender: "ANNA NOWAK",
        amount: 24_000,
        history: DEMO_HISTORY,
      }).candidates,
    ).toEqual([
      "Nowak Ewa: name_in_title, surname in sender",
      "Wiśniewski Kuba: name_in_title",
      "Wiśniewski Tomasz: surname in title",
    ]);
  });

  it("matches T. Wiśniewski to Tomasz, named in title and Sender, and not to Kuba", () => {
    expect(
      suggest({
        title: "Składka 2027 T. Wiśniewski",
        sender: "TOMASZ WIŚNIEWSKI",
        amount: 12_000,
        history: DEMO_HISTORY,
      }).candidates,
    ).toEqual([
      "Wiśniewski Tomasz: name_in_title, name_in_sender, history 6",
      "Wiśniewski Kuba: surname in title, surname in sender",
    ]);
  });
});

describe("suggestSettlement: names", () => {
  it.each<[string, Case, string, string[] | null]>([
    [
      "an initial followed by a dot is a first name",
      { title: "Składka I. Kowalska", sender: "X", amount: 12_000 },
      "filled",
      ["Kowalska Ilona 2026 – 12000"],
    ],
    [
      "the conjunction „i” is not an initial",
      { title: "Składka i Kowalska", sender: "X", amount: 12_000 },
      "candidates_only",
      null,
    ],
    [
      "-ski, -ska and -scy are one surname",
      { title: "Składka Jan i Ilona Kowalscy", sender: "X", amount: 24_000 },
      "filled",
      ["Kowalski Jan 2026 – 12000", "Kowalska Ilona 2026 – 12000"],
    ],
    [
      "-cki, -cka and -ccy are one surname",
      { title: "Składka Adam i Ola Nowiccy", sender: "X", amount: 24_000 },
      "filled",
      ["Nowicki Adam 2026 – 12000", "Nowicka Ola 2026 – 12000"],
    ],
    [
      "-dzki, -dzka and -dzcy are one surname",
      { title: "Składka Tadeusz Zawadzka", sender: "X", amount: 12_000 },
      "filled",
      ["Zawadzki Tadeusz 2026 – 12000"],
    ],
    [
      "a bank's diacritic-free Sender names the Member",
      { title: "Składka 2026", sender: "ZOFIA KAMINSKA", amount: 12_000 },
      "filled",
      ["Kamińska Zofia 2026 – 12000"],
    ],
    [
      "a Sender in „SURNAME NAME” order names the Member",
      { title: "Przelew", sender: "KOWALSKI JAN", amount: 12_000 },
      "filled",
      ["Kowalski Jan 2026 – 12000"],
    ],
    [
      "a decomposed title (NFD) reads as written",
      { title: "Składka Zofia Kamińska".normalize("NFD"), sender: "X", amount: 12_000 },
      "filled",
      ["Kamińska Zofia 2026 – 12000"],
    ],
    [
      "a hyphenated surname matches by either word",
      { title: "Składka Ewa Jeziorańska", sender: "X", amount: 12_000 },
      "filled",
      ["Nowak-Jeziorańska Ewa 2026 – 12000"],
    ],
    [
      "the fill follows the order of first mention",
      { title: "Składka Ola Nowicka i Adam Nowicki", sender: "X", amount: 24_000 },
      "filled",
      ["Nowicka Ola 2026 – 12000", "Nowicki Adam 2026 – 12000"],
    ],
    [
      "a membership number is not evidence",
      { title: "Składka #0003 2026", sender: "X", amount: 12_000 },
      "none",
      null,
    ],
  ])("%s", (_name, transfer, outcome, fill) => {
    const roster = club([
      ["Ilona", "Kowalska", "2026-01-01", []],
      ["Jan", "Kowalski", "2026-01-01", []],
      ["Zofia", "Kamińska", "2026-01-01", []],
      ["Ewa", "Nowak", "2026-01-01", []],
      ["Ewa", "Nowak-Jeziorańska", "2026-01-01", []],
      ["Ola", "Nowicka", "2026-01-01", []],
      ["Adam", "Nowicki", "2026-01-01", []],
      ["Tadeusz", "Zawadzki", "2026-01-01", []],
    ]);
    const result = suggest({ ...transfer, roster });
    expect(result.outcome).toBe(outcome);
    expect(result.fill).toEqual(fill);
  });

  it("never combines words from different people: „Jan Nowak i Anna Kowalska” is not Jan Kowalski", () => {
    const title = "Składka Jan Nowak i Anna Kowalska";
    // Anna owes only 2036 here, so her offer alone does not cover 240 zł.
    const owesOneYear = club([
      ["Anna", "Kowalska", "2026-01-01", paidYears(2026, 2035)],
      ["Jan", "Kowalski", "2026-01-01", []],
    ]);
    expect(suggest({ title, sender: "X", amount: 24_000, roster: owesOneYear })).toEqual({
      outcome: "not_whole",
      fill: null,
      candidates: ["Kowalska Anna: name_in_title", "Kowalski Jan: surname in title"],
    });
    // When her offer alone covers it, she is filled in, and still not Jan.
    const owesEveryYear = club([
      ["Anna", "Kowalska", "2026-01-01", []],
      ["Jan", "Kowalski", "2026-01-01", []],
    ]);
    expect(suggest({ title, sender: "X", amount: 12_000, roster: owesEveryYear }).fill).toEqual([
      "Kowalska Anna 2026 – 12000",
    ]);
  });

  it("ends a span at punctuation or a digit: „Jan Kowalski, Ewa Nowak” never names Ewa Kowalska", () => {
    const roster = club([
      ["Ewa", "Kowalska", "2026-01-01", []],
      ["Jan", "Kowalski", "2026-01-01", []],
      ["Ewa", "Nowak", "2026-01-01", []],
    ]);
    expect(
      suggest({ title: "Składka Jan Kowalski, Ewa Nowak", sender: "X", amount: 24_000, roster }),
    ).toEqual({
      outcome: "filled",
      fill: ["Kowalski Jan 2026 – 12000", "Nowak Ewa 2026 – 12000"],
      candidates: [
        "Kowalski Jan: name_in_title",
        "Nowak Ewa: name_in_title",
        "Kowalska Ewa: surname in title",
      ],
    });
    const pairs = (title: string) =>
      suggest({ title, sender: "X", amount: 12_000, roster }).candidates.filter((candidate) =>
        candidate.includes("name_in_title"),
      );
    expect(pairs("Jan Kowalski. Ewa Nowak")).toEqual([
      "Kowalski Jan: name_in_title",
      "Nowak Ewa: name_in_title",
    ]);
    expect(pairs("Kowalski Ewa")).toEqual(["Kowalska Ewa: name_in_title"]);
    expect(pairs("Kowalski 2026 Ewa")).toEqual([]);
    expect(pairs("Kowalski (Ewa)")).toEqual([]);
    expect(pairs("Kowalski / Ewa")).toEqual([]);
    // Spaces, a hyphen or an apostrophe keep a span, and so does an initial's own dot.
    expect(pairs("E.Kowalska")).toEqual(["Kowalska Ewa: name_in_title"]);
    expect(pairs("Ewa - Kowalska")).toEqual(["Kowalska Ewa: name_in_title"]);
    // „A i B S” stays within one segment too.
    expect(pairs("Jan i, Ewa Kowalscy")).toEqual(["Kowalska Ewa: name_in_title"]);
  });

  it("refuses an ambiguous span and lists both Members", () => {
    const roster = club([
      ["Kamil", "Wiśniewski", "2026-01-01", []],
      ["Kuba", "Wiśniewski", "2026-01-01", []],
    ]);
    expect(
      suggest({ title: "Składka K. Wiśniewski", sender: "BEATA ZIĘBA", amount: 12_000, roster }),
    ).toEqual({
      outcome: "ambiguous",
      fill: null,
      candidates: ["Wiśniewski Kamil: ambiguous", "Wiśniewski Kuba: ambiguous"],
    });
  });

  it("refuses when two Members share the full name", () => {
    const ledger = DEMO_CLUB.ledger(DEMO_CLUB.id("Nowak Ewa"));
    const result = suggestSettlement(
      { title: "Ewa Nowak", sender: "X", amount: money(12_000), currency: PLN },
      [
        { id: memberId("ewa-1"), firstName: "Ewa", lastName: "Nowak" },
        { id: memberId("ewa-7"), firstName: "Ewa", lastName: "Nowak" },
      ],
      [],
      { currency: PLN, ledger: () => ledger },
      LAST_YEAR,
    );
    expect(result.outcome).toBe("ambiguous");
    expect(result.candidates.map((candidate) => candidate.memberId)).toEqual(["ewa-1", "ewa-7"]);
  });

  it("refuses the whole fill when one span is ambiguous and another is not", () => {
    const roster = club([
      ["Ewa", "Nowak", "2026-01-01", []],
      ["Kamil", "Wiśniewski", "2026-01-01", []],
      ["Kuba", "Wiśniewski", "2026-01-01", []],
    ]);
    const result = suggest({
      title: "Składka Ewa Nowak i K. Wiśniewski",
      sender: "X",
      amount: 24_000,
      roster,
    });
    expect(result.outcome).toBe("ambiguous");
    expect(result.candidates[0]).toBe("Nowak Ewa: name_in_title");
  });

  it("lists a surname-only match as a candidate and fills nothing", () => {
    expect(
      suggest({ title: "Składka Lewandowski", sender: "BOGNA PSZCZÓŁKA", amount: 12_000 }),
    ).toEqual({
      outcome: "candidates_only",
      fill: null,
      candidates: ["Lewandowski Marek: surname in title"],
    });
  });

  it("never suggests from the amount alone", () => {
    // Ewa, Kuba, Kowalski Jan and others each owe exactly 120 zł.
    expect(suggest({ title: "Darowizna", sender: "FUNDACJA KACZY STAW", amount: 12_000 })).toEqual({
      outcome: "none",
      fill: null,
      candidates: [],
    });
  });

  it("lists at most 5 candidates, in the picker's order", () => {
    const roster = club(
      ["Adam", "Beata", "Celina", "Dawid", "Ewa", "Filip", "Gosia"].map((first): RosterEntry => [
        first,
        "Nowak",
        "2026-01-01",
        [],
      ]),
    );
    expect(suggest({ title: "Składka Nowak", sender: "X", amount: 12_000, roster })).toEqual({
      outcome: "candidates_only",
      fill: null,
      candidates: [
        "Nowak Adam: surname in title",
        "Nowak Beata: surname in title",
        "Nowak Celina: surname in title",
        "Nowak Dawid: surname in title",
        "Nowak Ewa: surname in title",
      ],
    });
  });

  it("ranks a named Member before history before a surname alone", () => {
    const roster = club([
      ["Adam", "Kowalski", "2026-01-01", []],
      ["Beata", "Lis", "2026-01-01", []],
      ["Celina", "Nowak", "2026-01-01", []],
    ]);
    expect(
      suggest({
        title: "Składka Kowalski, Celina Nowak",
        sender: "ZENON ZIĘBA",
        amount: 12_000,
        history: [["ZENON ZIĘBA", ["Lis Beata"]]],
        roster,
      }).candidates,
    ).toEqual([
      "Nowak Celina: name_in_title",
      "Lis Beata: history 1",
      "Kowalski Adam: surname in title",
    ]);
  });
});

describe("suggestSettlement: Sender history", () => {
  const roster = club([
    ["Ewa", "Nowak", "2026-01-10", paidYears(2026, 2026)],
    ["Kuba", "Wiśniewski", "2026-02-01", paidYears(2026, 2026)],
    ["Marek", "Lewandowski", "2026-01-01", []],
  ]);

  it("fills a consistent history's Members when the title names nobody", () => {
    expect(
      suggest({
        title: "Składka 2027",
        sender: "Anna  Nowak",
        amount: 24_000,
        history: [["ANNA NOWAK", ["Wiśniewski Kuba", "Nowak Ewa"]]],
        roster,
      }),
    ).toEqual({
      outcome: "filled",
      fill: ["Nowak Ewa 2027 – 12000", "Wiśniewski Kuba 2027 – 12000"],
      candidates: ["Nowak Ewa: history 1, surname in sender", "Wiśniewski Kuba: history 1"],
    });
  });

  it("fills nothing from an inconsistent history and lists its Members", () => {
    expect(
      suggest({
        title: "Składka",
        sender: "ZENON ZIĘBA",
        amount: 24_000,
        history: [
          ["ZENON ZIĘBA", ["Lewandowski Marek"]],
          ["Zenon Zięba", ["Nowak Ewa"]],
        ],
        roster,
      }),
    ).toEqual({
      outcome: "candidates_only",
      fill: null,
      candidates: ["Nowak Ewa: history 1", "Lewandowski Marek: history 1"],
    });
  });

  it("prefers the names in the title over the history", () => {
    expect(
      suggest({
        title: "Składka Marek Lewandowski",
        sender: "ZENON ZIĘBA",
        amount: 12_000,
        history: [["ZENON ZIĘBA", ["Nowak Ewa"]]],
        roster,
      }).fill,
    ).toEqual(["Lewandowski Marek 2026 – 12000"]);
  });

  it("refuses one named Member over several years when the history lists another", () => {
    expect(
      suggest({
        title: "Składka Kuba Wiśniewski",
        sender: "ANNA NOWAK",
        amount: 24_000,
        history: [["ANNA NOWAK", ["Nowak Ewa", "Wiśniewski Kuba"]]],
        roster,
      }),
    ).toEqual({
      outcome: "candidates_only",
      fill: null,
      candidates: [
        "Wiśniewski Kuba: name_in_title, history 1",
        "Nowak Ewa: history 1, surname in sender",
      ],
    });
  });

  it("ignores other Senders and Members no longer listed", () => {
    expect(
      suggest({
        title: "Składka",
        sender: "ZENON ZIĘBA",
        amount: 12_000,
        history: [["ZENON ZIEBA-KOWAL", ["Nowak Ewa"]]],
        roster,
      }).outcome,
    ).toBe("none");
    const result = suggestSettlement(
      { title: "Składka", sender: "ZENON", amount: money(12_000), currency: PLN },
      roster.members,
      [{ sender: "ZENON", memberIds: [memberId("someone else")] }],
      { currency: PLN, ledger: roster.ledger },
      LAST_YEAR,
    );
    expect(result).toEqual({ candidates: [], fill: null, outcome: "none" });
  });

  it("matches no history for a Sender with no letters", () => {
    expect(
      suggest({
        title: "Składka",
        sender: "123",
        amount: 12_000,
        history: [["456", ["Nowak Ewa"]]],
        roster,
      }).outcome,
    ).toBe("none");
  });
});

describe("suggestSettlement: the fill rule", () => {
  it("refuses Halina and Tadeusz's 300 zł as not whole", () => {
    expect(
      suggest({
        title: "Składka Halina Jasińska i Tadeusz Zawadzki",
        sender: "HALINA JASIŃSKA",
        amount: 30_000,
      }),
    ).toEqual({
      outcome: "not_whole",
      fill: null,
      candidates: [
        "Jasińska Halina: name_in_title, name_in_sender",
        "Zawadzki Tadeusz: name_in_title",
      ],
    });
  });

  it("refuses a Member who gets no positive row as not whole", () => {
    // Ewa takes the whole 120 zł, so Kuba's offer is 0.
    expect(
      suggest({ title: "Ewa Nowak i Kuba Wiśniewski", sender: "X", amount: 12_000 }).outcome,
    ).toBe("not_whole");
  });

  it("refuses a Member who owes nothing up to the last allocatable year", () => {
    const roster = club([["Ewa", "Nowak", "2026-01-01", paidYears(2026, 2036)]]);
    expect(suggest({ title: "Ewa Nowak", sender: "X", amount: 12_000, roster }).outcome).toBe(
      "not_whole",
    );
  });

  it("refuses a Member without a ledger as not whole", () => {
    const result = suggestSettlement(
      { title: "Ewa Nowak", sender: "X", amount: money(12_000), currency: PLN },
      [{ id: memberId("ewa"), firstName: "Ewa", lastName: "Nowak" }],
      [],
      { currency: PLN, ledger: () => null },
      LAST_YEAR,
    );
    expect(result.outcome).toBe("not_whole");
  });

  it("spreads one Member's amount over the owing years until it runs out", () => {
    const roster = club([["Kuba", "Wiśniewski", "2026-02-01", []]]);
    expect(suggest({ title: "Kuba Wiśniewski", sender: "X", amount: 30_000, roster }).fill).toEqual(
      [
        "Wiśniewski Kuba 2026 – 12000",
        "Wiśniewski Kuba 2027 – 12000",
        "Wiśniewski Kuba 2028 – 6000",
      ],
    );
  });

  it("refuses one Member over several years while another Member is a candidate", () => {
    // Only „Maria Kowalscy” is a span, so Jan, named by his surname alone, may be the rest.
    expect(
      suggest({ title: "Składka Jan oraz Maria Kowalscy", sender: "X", amount: 24_000 }),
    ).toEqual({
      outcome: "candidates_only",
      fill: null,
      candidates: ["Kowalska Maria: name_in_title", "Kowalski Jan: surname in title"],
    });
    // One year for her alone still fills, with Jan listed.
    expect(
      suggest({ title: "Składka Jan oraz Maria Kowalscy", sender: "X", amount: 12_000 }).fill,
    ).toEqual(["Kowalska Maria 2026 – 12000"]);
  });

  it("lets the title decide: a Sender who is a Member and pays for someone else is listed, not filled", () => {
    const roster = club([
      ["Zosia", "Kowalska", "2026-01-01", []],
      ["Jan", "Kowalski", "2026-01-01", []],
    ]);
    const transfer = { title: "Składka Zosia Kowalska", sender: "JAN KOWALSKI", roster };
    const candidates = [
      "Kowalska Zosia: name_in_title, surname in sender",
      "Kowalski Jan: name_in_sender, surname in title",
    ];
    expect(suggest({ ...transfer, amount: 12_000 })).toEqual({
      outcome: "filled",
      fill: ["Kowalska Zosia 2026 – 12000"],
      candidates,
    });
    // 240 zł would spread over Zosia's 2026 and 2027 while Jan is a candidate.
    expect(suggest({ ...transfer, amount: 24_000 })).toEqual({
      outcome: "candidates_only",
      fill: null,
      candidates,
    });
  });

  it("refuses a Transfer in another currency than the Rates, keeping the candidates", () => {
    expect(
      suggest({
        title: "Składka Ewa Nowak",
        sender: "X",
        amount: 12_000,
        currency: "EUR" as CurrencyCode,
      }),
    ).toEqual({
      outcome: "currency_mismatch",
      fill: null,
      candidates: ["Nowak Ewa: name_in_title"],
    });
  });

  it("gives each filled Member their reasons", () => {
    const result = suggestSettlement(
      {
        title: "Składka 2026 Ewa Nowak",
        sender: "EWA NOWAK",
        amount: money(12_000),
        currency: PLN,
      },
      DEMO_CLUB.members,
      [],
      { currency: PLN, ledger: DEMO_CLUB.ledger },
      LAST_YEAR,
    );
    expect(result.fill).toEqual([
      {
        memberId: DEMO_CLUB.id("Nowak Ewa"),
        reasons: [{ code: "name_in_title" }, { code: "name_in_sender" }],
        rows: [{ year: 2026, amount: 12_000 }],
      },
    ]);
  });
});
