// The demo club's people and settled history (demo self-host spec, Data Model). Static and
// deterministic: no randomness and no clock, so every run and every test sees the same club.
// Everyone here is fictional (engineering standards, principle 5). prisma/demo-seed.ts writes
// it; the demo bank export (prisma/demo/) and docs/demo.md name the anchors #1–#8.

/** One member profile of the demo Organization. */
export interface DemoProfile {
  membershipNumber: number;
  firstName: string;
  lastName: string;
  /** `YYYY-MM-DD`; its year is the Member's first dues year. */
  duesStartDate: string;
}

/** One row of a history Settlement: part of a Transfer for one Member and dues year. */
export interface DemoHistoryRow {
  membershipNumber: number;
  duesYear: number;
  /** Minor units of PLN. */
  amountMinor: number;
}

/** One settled Transfer of the history, with the rows its Settlement proposes. */
export interface DemoHistoryTransfer {
  /** `YYYY-MM-DD`. */
  transferDate: string;
  /** Minor units of PLN; the rows add up to it. */
  amountMinor: number;
  /** The payer's name in capitals, nothing else (D22). */
  sender: string;
  title: string;
  rows: readonly DemoHistoryRow[];
}

/**
 * Ewa and Kuba, the demo's Members with accounts. They start in 2026 and the history
 * allocates nothing to them: the scene's 240 zł Transfer is theirs.
 */
export const DEMO_MEMBERS = [
  {
    email: "ewa@kaczuszki.club",
    firstName: "Ewa",
    lastName: "Nowak",
    membershipNumber: 1,
    duesStartDate: "2026-01-10",
  },
  {
    email: "kuba@kaczuszki.club",
    firstName: "Kuba",
    lastName: "Wiśniewski",
    membershipNumber: 2,
    duesStartDate: "2026-02-01",
  },
] as const;

const RATE_MINOR = 12_000;

/**
 * What one Member has paid, by year. `paid` lists the fully paid years as runs; `partOf2026`
 * adds one Transfer of that many minor units for 2026; `advance` replaces 2026's Transfer by
 * one of 240 zł for 2026 and 2027; `couple` pays with the next Member, one Transfer a year.
 */
interface PaymentPlan {
  paid?: readonly (readonly [number, number])[];
  partOf2026?: number;
  advance?: true;
  couple?: true;
}

type RosterLine = readonly [number, string, string, string, PaymentPlan];

/** Through 2025, owing 2026: the renewal season. */
const THROUGH_2025: readonly RosterLine[] = [
  [9, "Agnieszka", "Wójcik", "2021-01-04", { paid: [[2021, 2025]] }],
  [10, "Michał", "Kowalczyk", "2022-01-03", { paid: [[2022, 2025]] }],
  [11, "Barbara", "Woźniak", "2023-01-02", { paid: [[2023, 2025]] }],
  [12, "Krzysztof", "Mazur", "2024-01-05", { paid: [[2024, 2025]] }],
  [13, "Anna", "Krawczyk", "2025-01-07", { paid: [[2025, 2025]] }],
  [14, "Andrzej", "Kaczmarek", "2021-01-08", { paid: [[2021, 2025]] }],
  [15, "Magdalena", "Piotrowska", "2022-01-09", { paid: [[2022, 2025]] }],
  [16, "Grzegorz", "Grabowski", "2023-01-04", { paid: [[2023, 2025]] }],
  [17, "Joanna", "Pawłowska", "2024-01-02", { paid: [[2024, 2025]] }],
  [18, "Łukasz", "Michalski", "2025-01-03", { paid: [[2025, 2025]] }],
  [19, "Monika", "Król", "2021-01-05", { paid: [[2021, 2025]] }],
  [20, "Rafał", "Wieczorek", "2022-01-07", { paid: [[2022, 2025]] }],
  [21, "Natalia", "Jabłońska", "2023-01-08", { paid: [[2023, 2025]] }],
  [22, "Dariusz", "Wróbel", "2024-01-09", { paid: [[2024, 2025]] }],
  [23, "Karolina", "Majewska", "2025-01-02", { paid: [[2025, 2025]] }],
  [24, "Marcin", "Olszewski", "2021-01-03", { paid: [[2021, 2025]] }],
  [25, "Aleksandra", "Stępień", "2022-01-04", { paid: [[2022, 2025]] }],
  [26, "Jakub", "Malinowski", "2023-01-05", { paid: [[2023, 2025]] }],
  [27, "Beata", "Jaworska", "2024-01-07", { paid: [[2024, 2025]] }],
  [28, "Wojciech", "Adamczyk", "2025-01-08", { paid: [[2025, 2025]] }],
  [29, "Ewelina", "Dudek", "2021-01-09", { paid: [[2021, 2025]] }],
  [30, "Sebastian", "Nowicki", "2022-01-02", { paid: [[2022, 2025]] }],
  [31, "Dorota", "Pawlak", "2023-01-03", { paid: [[2023, 2025]] }],
  [32, "Mateusz", "Górski", "2024-01-04", { paid: [[2024, 2025]] }],
];

const THROUGH_2026: readonly RosterLine[] = [
  [33, "Justyna", "Witkowska", "2021-01-05", { paid: [[2021, 2026]] }],
  [34, "Robert", "Walczak", "2022-01-07", { paid: [[2022, 2026]] }],
  [35, "Iwona", "Sikora", "2023-01-08", { paid: [[2023, 2026]] }],
  [36, "Kamil", "Baran", "2024-01-09", { paid: [[2024, 2026]] }],
  [37, "Alicja", "Rutkowska", "2025-01-02", { paid: [[2025, 2026]] }],
  [38, "Bartosz", "Michalak", "2026-01-03", { paid: [[2026, 2026]] }],
  [39, "Elżbieta", "Szewczyk", "2021-01-04", { paid: [[2021, 2026]] }],
  [40, "Damian", "Ostrowski", "2022-01-05", { paid: [[2022, 2026]] }],
  [41, "Renata", "Tomaszewska", "2023-01-07", { paid: [[2023, 2026]] }],
  [42, "Artur", "Pietrzak", "2024-01-08", { paid: [[2024, 2026]] }],
  [43, "Małgorzata", "Marciniak", "2025-01-09", { paid: [[2025, 2026]] }],
  [44, "Szymon", "Wróblewski", "2026-01-02", { paid: [[2026, 2026]] }],
  [45, "Weronika", "Zalewska", "2021-01-03", { paid: [[2021, 2026]] }],
  [46, "Patryk", "Jakubowski", "2022-01-04", { paid: [[2022, 2026]] }],
];

/** 240 zł in 2026 for 2026 and 2027. */
const IN_ADVANCE: readonly RosterLine[] = [
  [47, "Halina", "Jasińska", "2022-01-05", { paid: [[2022, 2025]], advance: true }],
  [48, "Tadeusz", "Zawadzki", "2024-01-07", { paid: [[2024, 2025]], advance: true }],
];

const WITH_A_GAP: readonly RosterLine[] = [
  [
    49,
    "Kinga",
    "Sadowska",
    "2021-01-08",
    {
      paid: [
        [2021, 2022],
        [2024, 2025],
      ],
    },
  ],
  [
    50,
    "Jerzy",
    "Bąk",
    "2022-01-09",
    {
      paid: [
        [2022, 2023],
        [2026, 2026],
      ],
    },
  ],
];

const PART_OF_2026: readonly RosterLine[] = [
  [51, "Paulina", "Chmielewska", "2021-01-02", { paid: [[2021, 2025]], partOf2026: 6_000 }],
  [52, "Mariusz", "Włodarczyk", "2023-01-03", { paid: [[2023, 2025]], partOf2026: 4_000 }],
  [53, "Teresa", "Borkowska", "2025-01-04", { paid: [[2025, 2025]], partOf2026: 8_000 }],
];

const THROUGH_2024: readonly RosterLine[] = [
  [54, "Ryszard", "Czarnecki", "2021-01-05", { paid: [[2021, 2024]] }],
  [55, "Julia", "Sawicka", "2023-01-07", { paid: [[2023, 2024]] }],
];

const NOTHING_SINCE_2024: readonly RosterLine[] = [
  [56, "Filip", "Sokołowski", "2024-03-01", {}],
  [57, "Urszula", "Urbańska", "2024-09-01", {}],
];

/** Joined in 2026 and paid nothing yet, like Ewa and Kuba. */
const JOINED_2026: readonly RosterLine[] = [
  [58, "Henryk", "Kubiak", "2026-03-01", {}],
  [59, "Emilia", "Maciejewska", "2026-04-15", {}],
  [60, "Stanisław", "Szczepański", "2026-05-01", {}],
  [61, "Wiktoria", "Kucharska", "2026-06-01", {}],
  [62, "Zbigniew", "Wilk", "2026-09-01", {}],
  [63, "Lena", "Kalinowska", "2026-10-01", {}],
  [64, "Oskar", "Lis", "2026-11-02", {}],
];

/**
 * #3–#8, the anchors the demo export and the guide use. #3 owes 2026; #4 paid half of it;
 * #5 never paid 2024; #6 and #7 pay together; #8 is paid through 2026.
 */
const ANCHORS: readonly RosterLine[] = [
  [3, "Marek", "Lewandowski", "2021-01-04", { paid: [[2021, 2025]] }],
  [4, "Zofia", "Kamińska", "2023-01-05", { paid: [[2023, 2025]], partOf2026: 6_000 }],
  [
    5,
    "Piotr",
    "Zieliński",
    "2022-01-07",
    {
      paid: [
        [2022, 2023],
        [2025, 2025],
      ],
    },
  ],
  [6, "Jan", "Kowalski", "2024-01-08", { paid: [[2024, 2025]], couple: true }],
  [7, "Maria", "Kowalska", "2024-01-08", { paid: [[2024, 2025]] }],
  [8, "Tomasz", "Wiśniewski", "2021-01-09", { paid: [[2021, 2026]] }],
];

const ROSTER_LINES: readonly RosterLine[] = [
  ...ANCHORS,
  ...THROUGH_2025,
  ...THROUGH_2026,
  ...IN_ADVANCE,
  ...WITH_A_GAP,
  ...PART_OF_2026,
  ...THROUGH_2024,
  ...NOTHING_SINCE_2024,
  ...JOINED_2026,
];

/** The 62 Members the seed adds next to Ewa and Kuba (#3–#64), with no account. */
export const DEMO_PROFILES: readonly DemoProfile[] = ROSTER_LINES.map(
  ([membershipNumber, firstName, lastName, duesStartDate]) => ({
    membershipNumber,
    firstName,
    lastName,
    duesStartDate,
  }),
).sort((a, b) => a.membershipNumber - b.membershipNumber);

/** All 64 Members, #1–#64. */
export const DEMO_ROSTER: readonly DemoProfile[] = [
  ...DEMO_MEMBERS.map(({ membershipNumber, firstName, lastName, duesStartDate }) => ({
    membershipNumber,
    firstName,
    lastName,
    duesStartDate,
  })),
  ...DEMO_PROFILES,
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** A day from 10 January to 27 March of `year`, after every start date in January. */
function paymentDate(membershipNumber: number, year: number): string {
  const month = 1 + (membershipNumber % 3);
  const day = 10 + ((membershipNumber * 7 + year) % 18);
  return `${year}-${pad(month)}-${pad(day)}`;
}

function upper(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.toLocaleUpperCase("pl-PL");
}

function initialled(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}. ${lastName}`;
}

function yearsOf(plan: PaymentPlan): number[] {
  return (plan.paid ?? []).flatMap(([from, to]) =>
    Array.from({ length: to - from + 1 }, (_, index) => from + index),
  );
}

function historyOf(line: RosterLine, partner: RosterLine | undefined): DemoHistoryTransfer[] {
  const [number, firstName, lastName, , plan] = line;
  const sender = upper(firstName, lastName);
  const transfers: DemoHistoryTransfer[] = [];
  for (const year of yearsOf(plan)) {
    if (plan.advance && year === 2026) continue;
    if (plan.couple && partner) {
      const [partnerNumber, partnerFirstName] = partner;
      transfers.push({
        transferDate: paymentDate(number, year),
        amountMinor: 2 * RATE_MINOR,
        sender,
        title: `Składka ${year} ${firstName} i ${partnerFirstName} Kowalscy`,
        rows: [
          { membershipNumber: number, duesYear: year, amountMinor: RATE_MINOR },
          { membershipNumber: partnerNumber, duesYear: year, amountMinor: RATE_MINOR },
        ],
      });
      continue;
    }
    transfers.push({
      transferDate: paymentDate(number, year),
      amountMinor: RATE_MINOR,
      sender,
      title: `Składka ${year} ${initialled(firstName, lastName)}`,
      rows: [{ membershipNumber: number, duesYear: year, amountMinor: RATE_MINOR }],
    });
  }
  if (plan.advance) {
    transfers.push({
      transferDate: paymentDate(number, 2026),
      amountMinor: 2 * RATE_MINOR,
      sender,
      title: `Składki 2026 i 2027 ${initialled(firstName, lastName)}`,
      rows: [
        { membershipNumber: number, duesYear: 2026, amountMinor: RATE_MINOR },
        { membershipNumber: number, duesYear: 2027, amountMinor: RATE_MINOR },
      ],
    });
  }
  if (plan.partOf2026 !== undefined) {
    transfers.push({
      transferDate: paymentDate(number, 2026),
      amountMinor: plan.partOf2026,
      sender,
      title: `Składka 2026 ${initialled(firstName, lastName)}, wpłata 1 z 2`,
      rows: [{ membershipNumber: number, duesYear: 2026, amountMinor: plan.partOf2026 }],
    });
  }
  return transfers;
}

/**
 * The club's settled Transfers from 2021 to 2026, oldest first (ties by the first row's
 * membership number). Mostly one 120 zł Transfer per Member and year; #6 pays for #7 too, and
 * #47 and #48 pay 2026 and 2027 together.
 */
export const DEMO_HISTORY: readonly DemoHistoryTransfer[] = ROSTER_LINES.flatMap((line) => {
  const plan = line[4];
  // A partner's years are paid by the couple's Transfer.
  if (ROSTER_LINES.some((other) => other[4].couple && other[0] + 1 === line[0])) return [];
  const partner = plan.couple ? ROSTER_LINES.find((other) => other[0] === line[0] + 1) : undefined;
  return historyOf(line, partner);
}).sort(
  (a, b) =>
    a.transferDate.localeCompare(b.transferDate) ||
    (a.rows[0]?.membershipNumber ?? 0) - (b.rows[0]?.membershipNumber ?? 0),
);
