import "server-only";
import {
  calendarDateFromIso,
  currencyFromCode,
  duesLedger,
  duesYearOf,
  lastAllocatableYear,
  memberId,
  minorUnitDigits,
  moneyFromMinorUnits,
  organizationId,
  rateSchedule,
  settleTransfer,
  transferId,
  ZERO,
  type Allocation,
  type CalendarDate,
  type CurrencyCode,
  type DuesLedger,
  type MemberDues,
  type MemberId,
  type Money,
  type ProposedAllocation,
  type RateStep,
} from "@open-members/core";
import { toMinorUnits } from "@/features/money/amount";
import { amountTextMessage } from "@/features/transfers/schemas";
import type { ActionResult } from "@/server/action-wrappers";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { safeErrorLabel } from "@/server/safe-error";
import { rowFieldKey, settlementIssueErrors, type SettlementErrors } from "./messages";
import { queueCursorOf } from "./queue";
import type { SettleTransferInput } from "./schemas";

// The save of one Settlement (settle-transfer spec, section 4, "The save"). Everything runs
// in one transaction at the default ReadCommitted level: claim the Transfer, lock the
// Members, read, decide with the core, write. Any refusal after the claim throws, so the
// version bump rolls back with it.

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/** A refusal after the claim: thrown to roll the transaction back, caught outside it. */
class SettlementRefused extends Error {
  constructor(readonly errors: SettlementErrors) {
    super("settlement.refused");
    this.name = "SettlementRefused";
  }
}

/** The claim found nothing to settle. Nothing was written, so it is returned, not thrown. */
type ClaimFailure = "transfer.not_found" | "settlement.already_settled" | "settlement.stale";

/** The Organization's Rates do not form a schedule: a configuration error (spec, section 3). */
class RatesNotConfigured extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "RatesNotConfigured";
  }
}

/**
 * A saved Settlement carries the settled Transfer's queue cursor, read from the claimed row,
 * so `then=next` goes on after it (#87); a refusal carries the action's result.
 */
export type SavedSettlement =
  { ok: true; cursor: string } | { ok: false; result: ActionResult<never> };

function money(minorUnits: bigint | number): Money {
  // Every amount column's CHECK keeps it a positive safe integer.
  const amount = moneyFromMinorUnits(Number(minorUnits));
  if (!amount.ok) throw new Error(amount.error);
  return amount.value;
}

function currency(code: string): CurrencyCode {
  const parsed = currencyFromCode(code);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}

function calendarDate(date: Date): CalendarDate {
  const parsed = calendarDateFromIso(date.toISOString().slice(0, 10));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}

/** Step 1: bump the version of an unsettled Transfer at the expected version. Locks the row. */
async function claimTransfer(
  tx: Tx,
  ctx: OrgContext,
  input: SettleTransferInput,
): Promise<ClaimFailure | null> {
  const claimed = await tx.transfer.updateMany({
    where: {
      organizationId: ctx.organizationId,
      id: input.transferId,
      version: input.version,
      allocations: { none: {} },
    },
    data: { version: { increment: 1 } },
  });
  if (claimed.count === 1) return null;
  const current = await tx.transfer.findFirst({
    where: { organizationId: ctx.organizationId, id: input.transferId },
    select: { _count: { select: { allocations: true } } },
  });
  if (!current) return "transfer.not_found";
  return current._count.allocations > 0 ? "settlement.already_settled" : "settlement.stale";
}

/** The rows' amounts in the Transfer's minor units, or each row's conversion error. */
function toProposed(
  input: SettleTransferInput,
  transferCurrency: CurrencyCode,
): { proposed: ProposedAllocation[]; conversionErrors: Record<string, string[]> } {
  const digits = minorUnitDigits(transferCurrency);
  const fieldErrors: Record<string, string[]> = {};
  const proposed = input.rows.map((row, index): ProposedAllocation => {
    const minorUnits = toMinorUnits(row.amount, digits);
    const amount = minorUnits.ok ? moneyFromMinorUnits(minorUnits.value) : minorUnits;
    if (!amount.ok) fieldErrors[rowFieldKey(index, "amount")] = [amountTextMessage(amount.error)];
    // ZERO stands in for an amount that does not convert, so the core still checks the row's
    // Member and year; its `amount_not_positive` for that row is dropped below.
    return {
      memberId: memberId(row.memberId),
      duesYear: row.duesYear,
      amount: amount.ok ? amount.value : ZERO,
    };
  });
  return { proposed, conversionErrors: fieldErrors };
}

/** Steps 2 and 3: lock the proposed Members in id order, then read their dues. */
async function lockAndReadMembers(
  tx: Tx,
  ctx: OrgContext,
  memberIds: readonly string[],
): Promise<Map<MemberId, MemberDues>> {
  const ids = [...new Set(memberIds)].sort();
  // Two Settlements touching one Member run one after the other, so R09 is checked against
  // committed Allocations; the fixed order rules out a deadlock (engineering standards).
  await tx.$queryRaw`
    SELECT id FROM member_profiles
    WHERE organization_id = ${ctx.organizationId}::uuid AND id = ANY(${ids}::uuid[])
    ORDER BY id
    FOR UPDATE`;
  const profiles = await tx.memberProfile.findMany({
    where: { organizationId: ctx.organizationId, id: { in: ids } },
    select: { id: true, duesStartDate: true },
  });
  const saved = await tx.allocation.findMany({
    where: { organizationId: ctx.organizationId, memberId: { in: ids } },
    select: {
      transferId: true,
      memberId: true,
      duesYear: true,
      amountMinor: true,
      currency: true,
      rateMinor: true,
    },
  });

  const members = new Map<MemberId, MemberDues>();
  for (const profile of profiles) {
    const allocations = saved
      .filter((allocation) => allocation.memberId === profile.id)
      .map((allocation): Allocation => ({
        transferId: transferId(allocation.transferId),
        memberId: memberId(allocation.memberId),
        // The column's CHECK keeps it within the core's range.
        duesYear: allocation.duesYear as Allocation["duesYear"],
        amount: money(allocation.amountMinor),
        currency: currency(allocation.currency),
        rate: money(allocation.rateMinor),
      }));
    members.set(memberId(profile.id), {
      memberId: memberId(profile.id),
      organizationId: organizationId(ctx.organizationId),
      duesStartDate: calendarDate(profile.duesStartDate),
      allocations,
    });
  }
  return members;
}

async function readRates(tx: Tx, ctx: OrgContext): Promise<RateStep[]> {
  const rows = await tx.duesRate.findMany({
    where: { organizationId: ctx.organizationId },
    select: { validFrom: true, amountMinor: true, currency: true },
  });
  return rows.map((row) => ({
    validFrom: calendarDate(row.validFrom),
    rate: money(row.amountMinor),
    currency: currency(row.currency),
  }));
}

/**
 * Settles one Transfer of the caller's Organization with the proposed rows, all or nothing
 * (R08). Returns the result its action gives back when nothing was saved: a claim failure,
 * the core's refusal as form errors, or `settlement.save_failed`. `action` names the caller
 * in the safe failure log.
 */
export async function saveSettlement(
  ctx: OrgContext,
  input: SettleTransferInput,
  action: string,
): Promise<SavedSettlement> {
  let claimFailure: ClaimFailure | null = null;
  let cursor = "";
  try {
    await db.$transaction(async (tx) => {
      claimFailure = await claimTransfer(tx, ctx, input);
      if (claimFailure) return;

      const transfer = await tx.transfer.findFirstOrThrow({
        where: { organizationId: ctx.organizationId, id: input.transferId },
        select: {
          id: true,
          amountMinor: true,
          currency: true,
          transferDate: true,
          createdAt: true,
        },
      });
      const transferCurrency = currency(transfer.currency);
      const transferAmount = money(transfer.amountMinor);
      const { proposed, conversionErrors } = toProposed(input, transferCurrency);
      const unconverted = (row: number | null) =>
        row !== null && rowFieldKey(row, "amount") in conversionErrors;

      const members = await lockAndReadMembers(
        tx,
        ctx,
        proposed.map((row) => row.memberId),
      );
      const schedule = rateSchedule(await readRates(tx, ctx));
      if (!schedule.ok) throw new RatesNotConfigured(schedule.error);

      const decided = settleTransfer({
        transfer: {
          id: transferId(input.transferId),
          organizationId: organizationId(ctx.organizationId),
          amount: transferAmount,
          currency: transferCurrency,
        },
        proposed,
        members,
        rates: schedule.value,
        lastYear: lastAllocatableYear(calendarDate(transfer.transferDate)),
      });
      // Every failed rule shows together (spec, section 1), conversion errors included. A
      // row whose amount did not convert can never pass the core (ZERO is not positive).
      if (!decided.ok) {
        const ledgers = new Map<MemberId, DuesLedger | null>();
        const ledgerOf = (id: MemberId): DuesLedger | null => {
          if (!ledgers.has(id)) {
            const member = members.get(id);
            const ledger = member ? duesLedger(member, schedule.value) : null;
            ledgers.set(id, ledger?.ok ? ledger.value : null);
          }
          return ledgers.get(id) ?? null;
        };
        const issues = decided.error.filter(
          (issue) => !(issue.code === "settlement.amount_not_positive" && unconverted(issue.row)),
        );
        const errors = settlementIssueErrors(issues, {
          currency: transferCurrency,
          transferAmount,
          rows: proposed,
          dueOf: (row) => {
            const proposedRow = proposed[row];
            const ledger = proposedRow ? ledgerOf(proposedRow.memberId) : null;
            return proposedRow && ledger ? ledger.yearDues(proposedRow.duesYear).due : ZERO;
          },
          startYearOf: (row) => {
            const member = members.get(proposed[row]?.memberId ?? memberId(""));
            return member ? duesYearOf(member.duesStartDate) : 0;
          },
        });
        throw new SettlementRefused({
          formErrors: errors.formErrors,
          fieldErrors: { ...errors.fieldErrors, ...conversionErrors },
        });
      }

      // Unreachable while ZERO fails the core; kept so a rule change cannot save a bad row.
      if (Object.keys(conversionErrors).length > 0) {
        throw new SettlementRefused({ formErrors: [], fieldErrors: conversionErrors });
      }

      await tx.allocation.createMany({
        data: decided.value.allocations.map((allocation) => ({
          organizationId: ctx.organizationId,
          transferId: allocation.transferId,
          memberId: allocation.memberId,
          duesYear: allocation.duesYear,
          amountMinor: BigInt(allocation.amount),
          currency: allocation.currency,
          rateMinor: BigInt(allocation.rate),
        })),
      });
      // `decided.value.events` (TransferSettled) has no consumer yet (spec, section 1).
      cursor = queueCursorOf(transfer);
    });
  } catch (error) {
    if (error instanceof SettlementRefused) {
      return { ok: false, result: { ok: false, ...error.errors } };
    }
    // A database message can quote a row, so log only the event, the action, the error's
    // name and code, and a configuration error's `rates.*` code (spec, section 4).
    console.error({
      event: "settlement.save_failed",
      action,
      error: safeErrorLabel(error),
      ...(error instanceof RatesNotConfigured ? { reason: error.code } : {}),
    });
    return { ok: false, result: { ok: false, error: "settlement.save_failed" } };
  }
  if (claimFailure) return { ok: false, result: { ok: false, error: claimFailure } };
  return { ok: true, cursor };
}
