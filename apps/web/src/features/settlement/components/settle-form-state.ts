import {
  duesLedger,
  duesYearFromNumber,
  memberId,
  minorUnitDigits,
  moneyFromMinorUnits,
  organizationId,
  rateSchedule,
  spreadExcess,
  transferId,
  type Allocation,
  type CurrencyCode,
  type DuesLedger,
  type DuesYear,
  type Money,
  type RateSchedule,
  type RateStep,
  type SpreadRow,
} from "@open-members/core";
import { parseAmountText, toMinorUnits } from "@/features/money/amount";
import { formatMoney } from "@/features/money/format";
import { formatCalendarDate } from "@/features/transfers/format";
import type { SettleMember, SettleTransfer } from "../queries";

// The settle form's screen state and the numbers it shows (settle-transfer spec, section 5).
// Pure functions, so they are tested without a browser. The core computes every due amount
// and the R09 move (`duesLedger`, `spreadExcess`), the same functions the server runs; the
// client checks only shape the screen, and the server decides.

/** The unsettled `getSettleForm` result the form starts from. */
export interface SettleFormData {
  transfer: SettleTransfer;
  rates: RateStep[];
  lastYear: DuesYear;
  members: SettleMember[];
}

/** One row as typed: the year's `<select>` value ("" before one is chosen) and the amount. */
export interface FormRow {
  key: number;
  year: string;
  amount: string;
}

export interface MemberBlock {
  memberId: string;
  rows: FormRow[];
}

export interface SettleFormState {
  blocks: MemberBlock[];
  /** The picker's value: a Member id, or "" for none. */
  picked: string;
  pickerError: string | null;
  /** The last R09 move, announced in the status region. */
  announcement: string;
  nextKey: number;
}

export const INITIAL_SETTLE_FORM_STATE: SettleFormState = {
  blocks: [],
  picked: "",
  pickerError: null,
  announcement: "",
  nextKey: 1,
};

export const PICK_MEMBER_MESSAGE = "Wybierz członka z listy.";

export type SettleFormEvent =
  | { type: "pick"; memberId: string }
  | { type: "addMember" }
  | { type: "removeMember"; memberId: string }
  | { type: "addRow"; memberId: string }
  | { type: "removeRow"; memberId: string; key: number }
  | { type: "setYear"; memberId: string; key: number; year: string }
  | { type: "setAmount"; memberId: string; key: number; amount: string }
  /** The amount field lost focus: R09 runs (P10). */
  | { type: "commitAmount"; memberId: string; key: number };

/** What every derived value needs: the Rate schedule and each Member's saved dues. */
export interface SettleFormContext {
  data: SettleFormData;
  currency: CurrencyCode;
  digits: number;
  schedule: RateSchedule;
  member(id: string): SettleMember | undefined;
  ledger(id: string): DuesLedger | null;
}

export function settleFormContext(data: SettleFormData): SettleFormContext {
  const built = rateSchedule(data.rates);
  // `getSettleForm` already refused a broken schedule; reaching this is a programming error.
  if (!built.ok) throw new Error(built.error);
  const schedule = built.value;
  const currency = data.transfer.currency;
  const members = new Map(data.members.map((member) => [member.id, member]));
  const ledgers = new Map<string, DuesLedger | null>();

  function ledger(id: string): DuesLedger | null {
    const cached = ledgers.get(id);
    if (cached !== undefined) return cached;
    const member = members.get(id);
    let result: DuesLedger | null = null;
    if (member) {
      const allocations = member.allocatedByYear.map(([year, amount, rate]): Allocation => ({
        // One summed Allocation per year stands for every saved one; the ledger only sums.
        transferId: transferId("saved"),
        memberId: memberId(member.id),
        duesYear: year as DuesYear,
        amount: amount as Money,
        currency: schedule.currency,
        rate: rate as Money,
      }));
      const built = duesLedger(
        {
          memberId: memberId(member.id),
          organizationId: organizationId("current"),
          duesStartDate: member.duesStartDate,
          allocations,
        },
        schedule,
      );
      result = built.ok ? built.value : null;
    }
    ledgers.set(id, result);
    return result;
  }

  return {
    data,
    currency,
    digits: minorUnitDigits(currency),
    schedule,
    member: (id) => members.get(id),
    ledger,
  };
}

/** The typed amount in minor units, or null when it does not parse or convert. */
export function parseRowAmount(text: string, digits: number): Money | null {
  const parsed = parseAmountText(text.trim());
  if (!parsed.ok) return null;
  const minorUnits = toMinorUnits(parsed.value, digits);
  if (!minorUnits.ok) return null;
  const money = moneyFromMinorUnits(minorUnits.value);
  return money.ok ? money.value : null;
}

/** The row's chosen year, or null before one is chosen. */
export function rowYear(row: FormRow): DuesYear | null {
  if (row.year === "") return null;
  const year = duesYearFromNumber(Number(row.year));
  return year.ok ? year.value : null;
}

/** An amount as the amount field shows it: `12000` → `120,00`. */
export function amountText(amount: Money, digits: number): string {
  if (digits === 0) return String(amount);
  const padded = String(amount).padStart(digits + 1, "0");
  return `${padded.slice(0, -digits)},${padded.slice(-digits)}`;
}

function updateBlock(
  state: SettleFormState,
  id: string,
  update: (block: MemberBlock) => MemberBlock,
): SettleFormState {
  return {
    ...state,
    blocks: state.blocks.map((block) => (block.memberId === id ? update(block) : block)),
  };
}

function updateRow(
  state: SettleFormState,
  id: string,
  key: number,
  update: (row: FormRow) => FormRow,
): SettleFormState {
  return updateBlock(state, id, (block) => ({
    ...block,
    rows: block.rows.map((row) => (row.key === key ? update(row) : row)),
  }));
}

/** Rows with a year first, oldest first; rows without one keep their order after them. */
function sortRows(rows: FormRow[]): FormRow[] {
  const year = (row: FormRow) => rowYear(row) ?? Number.POSITIVE_INFINITY;
  return [...rows].sort((left, right) => year(left) - year(right));
}

/**
 * R09 for one row (P10): caps the row at what its year still owes after the Member's other
 * rows and moves the excess to the following years that owe something, oldest first, with
 * the core's `spreadExcess`. A year that already has a row is topped up, not duplicated.
 */
function spreadRow(
  context: SettleFormContext,
  state: SettleFormState,
  id: string,
  key: number,
): SettleFormState {
  const block = state.blocks.find((candidate) => candidate.memberId === id);
  const row = block?.rows.find((candidate) => candidate.key === key);
  const ledger = context.ledger(id);
  if (!block || !row || !ledger) return state;
  const year = rowYear(row);
  const amount = parseRowAmount(row.amount, context.digits);
  if (year === null || amount === null) return { ...state, announcement: "" };

  const others = block.rows.filter((candidate) => candidate.key !== key);
  const pending: SpreadRow[] = others.flatMap((other) => {
    const otherYear = rowYear(other);
    if (otherYear === null) return [];
    return [
      { year: otherYear, amount: parseRowAmount(other.amount, context.digits) ?? (0 as Money) },
    ];
  });
  const { moved } = spreadExcess(ledger, pending, { year, amount }, context.data.lastYear);
  if (moved.length === 0) return { ...state, announcement: "" };

  let nextKey = state.nextKey;
  const movedTotal = moved.reduce((sum, entry) => sum + entry.amount, 0);
  const rows = block.rows.map((candidate) =>
    candidate.key === key
      ? { ...candidate, amount: amountText((amount - movedTotal) as Money, context.digits) }
      : candidate,
  );
  for (const entry of moved) {
    const index = rows.findIndex(
      (candidate) => candidate.key !== key && rowYear(candidate) === entry.year,
    );
    const target = rows[index];
    if (target) {
      const current = parseRowAmount(target.amount, context.digits);
      // Leave the inputs intact so the Operator can correct the invalid amount.
      if (current === null && target.amount.trim() !== "") return { ...state, announcement: "" };
      rows[index] = {
        ...target,
        amount: amountText(((current ?? 0) + entry.amount) as Money, context.digits),
      };
    } else {
      rows.push({
        key: nextKey++,
        year: String(entry.year),
        amount: amountText(entry.amount, context.digits),
      });
    }
  }

  const announcement =
    "Nadwyżkę przeniesiono na kolejne lata: " +
    moved
      .map((entry) => `${entry.year} – ${formatMoney(entry.amount, context.currency)}`)
      .join(", ") +
    ".";
  return {
    ...updateBlock(state, id, (current) => ({ ...current, rows: sortRows(rows) })),
    nextKey,
    announcement,
  };
}

/** The form's reducer. Every event is an edit, which the component also uses to clear stale errors. */
export function settleFormReducer(context: SettleFormContext) {
  return (state: SettleFormState, event: SettleFormEvent): SettleFormState => {
    switch (event.type) {
      case "pick":
        return { ...state, picked: event.memberId, pickerError: null };
      case "addMember": {
        if (state.picked === "" || !context.member(state.picked)) {
          return { ...state, pickerError: PICK_MEMBER_MESSAGE };
        }
        if (state.blocks.some((block) => block.memberId === state.picked)) {
          return { ...state, picked: "", pickerError: null };
        }
        // Q4: one empty row; offering a year and an amount is #24.
        return {
          ...state,
          blocks: [
            ...state.blocks,
            { memberId: state.picked, rows: [{ key: state.nextKey, year: "", amount: "" }] },
          ],
          picked: "",
          pickerError: null,
          nextKey: state.nextKey + 1,
        };
      }
      case "removeMember":
        return {
          ...state,
          blocks: state.blocks.filter((block) => block.memberId !== event.memberId),
          announcement: "",
        };
      case "addRow":
        return {
          ...updateBlock(state, event.memberId, (block) => ({
            ...block,
            rows: [...block.rows, { key: state.nextKey, year: "", amount: "" }],
          })),
          nextKey: state.nextKey + 1,
        };
      case "removeRow":
        return updateBlock(state, event.memberId, (block) => ({
          ...block,
          rows: block.rows.filter((row) => row.key !== event.key),
        }));
      case "setYear": {
        const changed = updateRow(state, event.memberId, event.key, (row) => ({
          ...row,
          year: event.year,
        }));
        return spreadRow(context, changed, event.memberId, event.key);
      }
      case "setAmount":
        return updateRow(state, event.memberId, event.key, (row) => ({
          ...row,
          amount: event.amount,
        }));
      case "commitAmount":
        return spreadRow(context, state, event.memberId, event.key);
    }
  };
}

/**
 * The rows an event added, removed or changed (year or amount), by key. An empty list means
 * the event edited nothing the form submits, so a server message about it is still current.
 */
export function editedRowKeys(previous: SettleFormState, next: SettleFormState): number[] {
  const rowsOf = (state: SettleFormState) =>
    new Map(state.blocks.flatMap((block) => block.rows.map((row) => [row.key, row] as const)));
  const before = rowsOf(previous);
  const after = rowsOf(next);
  const edited = new Set<number>();
  for (const [key, row] of after) {
    const old = before.get(key);
    if (!old || old.year !== row.year || old.amount !== row.amount) edited.add(key);
  }
  for (const key of before.keys()) if (!after.has(key)) edited.add(key);
  return [...edited];
}

/** The rows in submit order, with each row's key, so returned row errors find their row. */
export function submittedRows(state: SettleFormState): { key: number; json: unknown }[] {
  return state.blocks.flatMap((block) =>
    block.rows.map((row) => ({
      key: row.key,
      json: {
        memberId: block.memberId,
        duesYear: row.year === "" ? null : Number(row.year),
        amount: row.amount,
      },
    })),
  );
}

/** The hidden `allocations` field: the rows as JSON (spec, section 4, Input). */
export function serializeRows(state: SettleFormState): string {
  return JSON.stringify(submittedRows(state).map((row) => row.json));
}

export interface YearOption {
  value: string;
  label: string;
  disabled: boolean;
}

/** P13: from the Member's start year to the last allocatable year, each with what is due. */
export function yearOptions(context: SettleFormContext, id: string): YearOption[] {
  const ledger = context.ledger(id);
  if (!ledger) return [];
  const options: YearOption[] = [];
  for (let year = ledger.startYear; year <= context.data.lastYear; year++) {
    const { due } = ledger.yearDues(year as DuesYear);
    options.push(
      due > 0
        ? {
            value: String(year),
            label: `${year} (należne ${formatMoney(due, context.currency)})`,
            disabled: false,
          }
        : { value: String(year), label: `${year} (opłacony)`, disabled: true },
    );
  }
  return options;
}

export interface MemberSummary {
  label: string;
  /** „10.01.2026”. */
  duesStart: string;
  /** „31.12.2025”, or „brak”. */
  paidThrough: string;
}

export function memberSummary(context: SettleFormContext, id: string): MemberSummary | null {
  const member = context.member(id);
  if (!member) return null;
  const paidThrough = context.ledger(id)?.paidThrough ?? null;
  return {
    label: member.label,
    duesStart: formatCalendarDate(member.duesStartDate),
    paidThrough: paidThrough ? formatCalendarDate(paidThrough) : "brak",
  };
}

/** P06: whether the row's year ends up paid, counting every row of the Member for that year. */
export function rowNote(
  context: SettleFormContext,
  block: MemberBlock,
  row: FormRow,
): string | null {
  const year = rowYear(row);
  const amount = parseRowAmount(row.amount, context.digits);
  const ledger = context.ledger(block.memberId);
  if (year === null || amount === null || amount === 0 || !ledger) return null;
  const typed = block.rows
    .filter((candidate) => rowYear(candidate) === year)
    .reduce(
      (sum, candidate) => sum + BigInt(parseRowAmount(candidate.amount, context.digits) ?? 0),
      0n,
    );
  const missing = BigInt(ledger.yearDues(year).due) - typed;
  return missing > 0n
    ? `Rok ${year} pozostanie nieopłacony: brakuje ${formatMoney(missing, context.currency)}.`
    : `Rok ${year} zostanie opłacony.`;
}

/** P05: the running total above the buttons. */
export function totalsText(context: SettleFormContext, state: SettleFormState): string {
  const allocated = state.blocks
    .flatMap((block) => block.rows)
    .reduce((sum, row) => sum + BigInt(parseRowAmount(row.amount, context.digits) ?? 0), 0n);
  const total = context.data.transfer.amountMinor;
  const money = (amount: Money | bigint) => formatMoney(amount, context.currency);
  const head = `Przypisano: ${money(allocated)} z ${money(total)}.`;
  const remainder = BigInt(total) - allocated;
  if (remainder > 0n) return `${head} Pozostało do przypisania: ${money(remainder)}.`;
  if (remainder < 0n)
    return `${head} Przypisania przekraczają kwotę przelewu o ${money(-remainder)}.`;
  return head;
}
