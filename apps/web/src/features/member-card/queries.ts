import "server-only";
import {
  currencyFromCode,
  duesLedger,
  memberId,
  moneyFromMinorUnits,
  organizationId,
  rateSchedule,
  transferId,
  type Allocation,
  type CalendarDate,
  type CurrencyCode,
  type Money,
  type RateStep,
} from "@open-members/core";
import { calendarDateFromDb } from "@/features/transfers/dates";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";

/** What the card on the Member panel home shows (member card spec, PR 2). No email (D08). */
export interface OwnCard {
  membershipNumber: number;
  firstName: string;
  lastName: string;
  /** `null`: no dues year is fully paid from the start year (R06). */
  paidThrough: CalendarDate | null;
}

/**
 * A configuration or data error the card cannot show around: a `rates.*` or
 * `dues.currency_mismatch` code. Its message is the code only, never an amount, so the log
 * the error boundary leaves holds nothing personal (spec, E2).
 */
class CardDuesError extends Error {
  constructor(code: string) {
    super(code);
    this.name = "CardDuesError";
  }
}

function money(minorUnits: bigint): Money {
  // Every amount column's CHECK keeps it a positive safe integer.
  const amount = moneyFromMinorUnits(Number(minorUnits));
  if (!amount.ok) throw new CardDuesError(amount.error);
  return amount.value;
}

function currency(code: string): CurrencyCode {
  const parsed = currencyFromCode(code);
  if (!parsed.ok) throw new CardDuesError(parsed.error);
  return parsed.value;
}

/**
 * The signed-in Member's own card. It takes only the guard's context, never an id, so no
 * request can name another Member; the `userId` filter is defence in depth on top of
 * `memberId`, as in `getOwnDetails`. The profile, the Allocations and the Rates come from one
 * snapshot, so a Settlement committing meanwhile shows entirely or not at all (E4). The date
 * is the core ledger's `paidThrough`; nothing here counts years. Never add `"use cache"`:
 * this is personal data, and a new Settlement must show on the next load.
 *
 * Returns null when the profile was unlinked, deleted or relinked between the guard and this
 * query; the page then calls `notFound()` (E1).
 */
export async function getOwnCard(ctx: OrgContext): Promise<OwnCard | null> {
  return db.$transaction(
    async (tx): Promise<OwnCard | null> => {
      const profile = await tx.memberProfile.findFirst({
        where: { organizationId: ctx.organizationId, id: ctx.memberId, userId: ctx.userId },
        select: {
          id: true,
          membershipNumber: true,
          firstName: true,
          lastName: true,
          duesStartDate: true,
        },
      });
      if (!profile) return null;

      const saved = await tx.allocation.findMany({
        where: { organizationId: ctx.organizationId, memberId: profile.id },
        select: {
          transferId: true,
          duesYear: true,
          amountMinor: true,
          currency: true,
          rateMinor: true,
        },
      });
      const rateRows = await tx.duesRate.findMany({
        where: { organizationId: ctx.organizationId },
        select: { validFrom: true, amountMinor: true, currency: true },
      });

      const rates: RateStep[] = rateRows.map((row) => ({
        validFrom: calendarDateFromDb(row.validFrom),
        rate: money(row.amountMinor),
        currency: currency(row.currency),
      }));
      const schedule = rateSchedule(rates);
      if (!schedule.ok) throw new CardDuesError(schedule.error);

      const allocations = saved.map((allocation): Allocation => ({
        transferId: transferId(allocation.transferId),
        memberId: memberId(profile.id),
        // The column's CHECK keeps it within the core's range.
        duesYear: allocation.duesYear as Allocation["duesYear"],
        amount: money(allocation.amountMinor),
        currency: currency(allocation.currency),
        rate: money(allocation.rateMinor),
      }));
      const ledger = duesLedger(
        {
          memberId: memberId(profile.id),
          organizationId: organizationId(ctx.organizationId),
          duesStartDate: calendarDateFromDb(profile.duesStartDate),
          allocations,
        },
        schedule.value,
      );
      if (!ledger.ok) throw new CardDuesError(ledger.error);

      return {
        membershipNumber: profile.membershipNumber,
        firstName: profile.firstName,
        lastName: profile.lastName,
        paidThrough: ledger.value.paidThrough,
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
