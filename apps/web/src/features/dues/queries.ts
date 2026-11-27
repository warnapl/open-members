import "server-only";
import {
  currencyFromCode,
  memberId,
  moneyFromMinorUnits,
  organizationId,
  rateSchedule,
  transferId,
  type Allocation,
  type CalendarDate,
  type CurrencyCode,
  type MemberDues,
  type Money,
  type RateSchedule,
  type RateStep,
} from "@open-members/core";
import { calendarDateFromDb } from "@/features/transfers/dates";
import type { DbTransaction } from "@/server/db";
import type { OrgContext } from "@/server/org-context";

/**
 * A configuration or data error a dues reader cannot show around: a `rates.*`, `money.*`,
 * `currency.*` or `dues.currency_mismatch` code. Its message is the code only, never an
 * amount or a name, so the log the error boundary leaves holds nothing personal (member card
 * spec, E2; members-list spec, E3). It cannot happen after the #17 migration and seed.
 */
export class DuesDataError extends Error {
  constructor(code: string) {
    super(code);
    this.name = "DuesDataError";
  }
}

function money(minorUnits: bigint): Money {
  // Every amount column's CHECK keeps it a positive safe integer.
  const amount = moneyFromMinorUnits(Number(minorUnits));
  if (!amount.ok) throw new DuesDataError(amount.error);
  return amount.value;
}

function currency(code: string): CurrencyCode {
  const parsed = currencyFromCode(code);
  if (!parsed.ok) throw new DuesDataError(parsed.error);
  return parsed.value;
}

/** A Member whose dues the caller wants: a profile it has already read in its own filter. */
export interface DuesMember {
  id: string;
  duesStartDate: CalendarDate;
}

/**
 * The Organization's Rate schedule and each listed Member's dues input, read inside the
 * caller's transaction so profiles, Allocations and Rates come from one snapshot
 * (members-list spec, section 2). The caller passes the profiles it already read, so this
 * never reads a Member outside the caller's filter; the Allocations are filtered by the
 * Organization too, so a profile id of another Organization finds nothing. Every listed
 * Member gets an entry, an empty one without Allocations. Callers build the ledger or the
 * summary from the result with the core; nothing here counts years.
 */
export async function loadMemberDues(
  ctx: OrgContext,
  tx: DbTransaction,
  members: readonly DuesMember[],
): Promise<{ rates: RateSchedule; dues: ReadonlyMap<string, MemberDues> }> {
  const rateRows = await tx.duesRate.findMany({
    where: { organizationId: ctx.organizationId },
    select: { validFrom: true, amountMinor: true, currency: true },
  });
  const steps: RateStep[] = rateRows.map((row) => ({
    validFrom: calendarDateFromDb(row.validFrom),
    rate: money(row.amountMinor),
    currency: currency(row.currency),
  }));
  const rates = rateSchedule(steps);
  if (!rates.ok) throw new DuesDataError(rates.error);

  const saved =
    members.length === 0
      ? []
      : await tx.allocation.findMany({
          where: {
            organizationId: ctx.organizationId,
            memberId: { in: members.map((member) => member.id) },
          },
          select: {
            transferId: true,
            memberId: true,
            duesYear: true,
            amountMinor: true,
            currency: true,
            rateMinor: true,
          },
        });

  const byMember = new Map<string, Allocation[]>(members.map((member) => [member.id, []]));
  for (const allocation of saved) {
    byMember.get(allocation.memberId)?.push({
      transferId: transferId(allocation.transferId),
      memberId: memberId(allocation.memberId),
      // The column's CHECK keeps it within the core's range.
      duesYear: allocation.duesYear as Allocation["duesYear"],
      amount: money(allocation.amountMinor),
      currency: currency(allocation.currency),
      rate: money(allocation.rateMinor),
    });
  }

  const dues = new Map<string, MemberDues>(
    members.map((member) => [
      member.id,
      {
        memberId: memberId(member.id),
        organizationId: organizationId(ctx.organizationId),
        duesStartDate: member.duesStartDate,
        allocations: byMember.get(member.id) ?? [],
      },
    ]),
  );
  return { rates: rates.value, dues };
}
