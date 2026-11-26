import type { CurrencyCode } from "./currency.ts";
import { duesLedger, type Allocation, type DuesLedger, type MemberDues } from "./dues-ledger.ts";
import type { DuesYear } from "./dues-year.ts";
import type { MemberId, OrganizationId, TransferId } from "./ids.ts";
import type { Money } from "./money.ts";
import type { RateSchedule } from "./rate-schedule.ts";
import { err, ok, type Result } from "./result.ts";

/** One row of a Settlement as the Operator proposes it. */
export interface ProposedAllocation {
  readonly memberId: MemberId;
  readonly duesYear: DuesYear;
  /** Minor units of the Transfer's currency. */
  readonly amount: Money;
}

export type SettlementErrorCode =
  | "settlement.empty"
  | "settlement.sum_mismatch"
  | "settlement.amount_not_positive"
  | "settlement.duplicate_year"
  | "settlement.year_before_start"
  | "settlement.year_out_of_range"
  | "settlement.exceeds_due"
  | "settlement.member_not_found"
  | "settlement.currency_mismatch";

export interface SettlementIssue {
  readonly code: SettlementErrorCode;
  /** Index into `proposed`; `null` for the whole Settlement. */
  readonly row: number | null;
}

/** Returned with a saved Settlement (ADR-0002); no consumer reads it yet. */
export interface TransferSettled {
  readonly type: "TransferSettled";
  readonly transferId: TransferId;
  /** Each Member once, in the order of the first row for them. */
  readonly memberIds: readonly MemberId[];
}

/**
 * Checks a Settlement of one Transfer (D24) and returns its Allocations (R02, R03, R08, R09).
 * Returns every failed rule, so the form shows them together:
 *
 * - no rows (`empty`);
 * - the Transfer's currency differing from the schedule's (`currency_mismatch`, whole
 *   Settlement), or a Member whose saved Allocations are in another currency
 *   (`currency_mismatch` on that Member's rows);
 * - a row whose amount is not positive;
 * - the same Member and year twice (on the later row, P07);
 * - a Member missing from `members` or of another Organization (both `member_not_found`, so
 *   another Organization's Member looks like a missing one);
 * - a year before the Member's start year, or after `lastYear`;
 * - a row above what is still due for its year after the Member's saved Allocations and the
 *   rows before it (`exceeds_due`, R09);
 * - rows that do not add up to the Transfer's amount (`sum_mismatch`, R03), checked only when
 *   every row is otherwise valid.
 *
 * Whether the Transfer is already settled or changed is the database's state at save time
 * and is checked by the caller. On success each Allocation carries the Transfer's currency
 * and its year's Rate (spec Q2), with one `TransferSettled` event.
 */
export function settleTransfer(input: {
  transfer: {
    id: TransferId;
    organizationId: OrganizationId;
    amount: Money;
    currency: CurrencyCode;
  };
  proposed: readonly ProposedAllocation[];
  /** Must hold every proposed Member. */
  members: ReadonlyMap<MemberId, MemberDues>;
  rates: RateSchedule;
  /** The newest year that may be allocated (`lastAllocatableYear`). */
  lastYear: DuesYear;
}): Result<
  { allocations: readonly Allocation[]; events: readonly TransferSettled[] },
  readonly SettlementIssue[]
> {
  const { transfer, proposed, members, rates, lastYear } = input;
  const issues: SettlementIssue[] = [];

  if (proposed.length === 0) issues.push({ code: "settlement.empty", row: null });
  const matchingCurrency = transfer.currency === rates.currency;
  if (!matchingCurrency) {
    issues.push({ code: "settlement.currency_mismatch", row: null });
  }

  const ledgers = new Map<MemberId, Result<DuesLedger, unknown>>();
  const ledgerOf = (member: MemberDues): Result<DuesLedger, unknown> => {
    const cached = ledgers.get(member.memberId);
    if (cached !== undefined) return cached;
    const ledger = duesLedger(member, rates);
    ledgers.set(member.memberId, ledger);
    return ledger;
  };

  // Unvalidated row totals can exceed the range of Money.
  const proposedSoFar = new Map<string, bigint>();
  proposed.forEach((row, index) => {
    const add = (code: SettlementErrorCode) => issues.push({ code, row: index });
    const key = `${row.memberId}\u0000${row.duesYear}`;
    const before = proposedSoFar.get(key);
    const positive = row.amount > 0;
    const previousTotal = before ?? 0n;

    if (!positive) add("settlement.amount_not_positive");
    if (before !== undefined) add("settlement.duplicate_year");
    const proposedTotal = positive ? previousTotal + BigInt(row.amount) : previousTotal;
    proposedSoFar.set(key, proposedTotal);

    const member = members.get(row.memberId);
    if (member === undefined || member.organizationId !== transfer.organizationId) {
      add("settlement.member_not_found");
      return;
    }
    const ledger = ledgerOf(member);
    if (!ledger.ok) {
      add("settlement.currency_mismatch");
      return;
    }
    if (row.duesYear < ledger.value.startYear) {
      add("settlement.year_before_start");
      return;
    }
    if (row.duesYear > lastYear) {
      add("settlement.year_out_of_range");
      return;
    }
    if (
      matchingCurrency &&
      positive &&
      proposedTotal > BigInt(ledger.value.yearDues(row.duesYear).due)
    ) {
      add("settlement.exceeds_due");
    }
  });

  if (issues.length === 0) {
    const total = proposed.reduce((sum, row) => sum + BigInt(row.amount), 0n);
    if (total !== BigInt(transfer.amount)) {
      issues.push({ code: "settlement.sum_mismatch", row: null });
    }
  }
  if (issues.length > 0) return err(issues);

  const allocations = proposed.map((row): Allocation => ({
    transferId: transfer.id,
    memberId: row.memberId,
    duesYear: row.duesYear,
    amount: row.amount,
    currency: transfer.currency,
    rate: rates.rateFor(row.duesYear),
  }));
  const memberIds = [...new Set(proposed.map((row) => row.memberId))];
  return ok({
    allocations,
    events: [{ type: "TransferSettled", transferId: transfer.id, memberIds }],
  });
}
