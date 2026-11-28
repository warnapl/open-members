import "server-only";
import {
  currencyFromCode,
  moneyFromMinorUnits,
  sumMoney,
  type CalendarDate,
  type CurrencyCode,
  type Money,
} from "@open-members/core";
import { calendarDateFromDb } from "@/features/transfers/dates";
import { db } from "@/server/db";
import type { MemberContext } from "@/server/org-context";

/** One dues year of a Transfer, as far as this Member's Allocation covers it. */
export interface OwnPaymentYear {
  year: number;
  amount: Money;
}

/**
 * One row of „Historia wpłat” (transfer history spec, Q1): a Transfer settled for the
 * signed-in Member, with only that Member's part of it. It holds no Transfer id, amount,
 * Sender or title (Q2), so nothing here can name another person or the whole amount.
 */
export interface OwnPayment {
  /** The Transfer's bank date. */
  transferDate: CalendarDate;
  /** The Transfer's currency, which all its Allocations share (ADR-0004). */
  currency: CurrencyCode;
  /** The sum of this Member's Allocations of this Transfer. */
  total: Money;
  /** This Member's Allocations of this Transfer, oldest year first. */
  years: OwnPaymentYear[];
}

/**
 * A data error the history cannot show around. Its message is a code only, never an amount
 * or a name, so the log the error boundary leaves holds nothing personal.
 */
class PaymentHistoryError extends Error {
  constructor(code: string) {
    super(code);
    this.name = "PaymentHistoryError";
  }
}

function money(minorUnits: bigint): Money {
  // The column's CHECK keeps every amount a positive safe integer.
  const amount = moneyFromMinorUnits(Number(minorUnits));
  if (!amount.ok) throw new PaymentHistoryError(amount.error);
  return amount.value;
}

function currency(code: string): CurrencyCode {
  const parsed = currencyFromCode(code);
  if (!parsed.ok) throw new PaymentHistoryError(parsed.error);
  return parsed.value;
}

interface Group {
  id: string;
  transferDate: Date;
  createdAt: Date;
  currency: CurrencyCode;
  years: OwnPaymentYear[];
}

/** The register's order: Transfer date, then when it was entered, then id, each descending. */
function registerOrder(a: Group, b: Group): number {
  return (
    b.transferDate.getTime() - a.transferDate.getTime() ||
    b.createdAt.getTime() - a.createdAt.getTime() ||
    (a.id < b.id ? 1 : a.id > b.id ? -1 : 0)
  );
}

/**
 * The signed-in Member's own Transfer history: every Transfer with at least one Allocation
 * to them, newest first. It takes only the guard's context, never an id, so no request can
 * name another Member; the `userId` filter is defence in depth on top of `memberId`, as in
 * `getOwnDetails`. The profile check and the Allocations come from one snapshot, so a
 * Settlement or a deletion committing meanwhile shows entirely or not at all (E2).
 *
 * It reads the Allocations only: never the Transfer's amount, Sender or title (Q2), never
 * another Member's Allocation, and no Rate, start date or ledger (P6). Totals are summed
 * within one Transfer, whose Allocations all carry its currency, and never across Transfers.
 * Never add `"use cache"`: this is personal and financial data, and a new Settlement must
 * show on the next load.
 *
 * Returns null when the profile was unlinked, deleted or relinked between the guard and this
 * query; the page then calls `notFound()` (E1).
 */
export async function getOwnPayments(ctx: MemberContext): Promise<OwnPayment[] | null> {
  return db.$transaction(
    async (tx): Promise<OwnPayment[] | null> => {
      const profile = await tx.memberProfile.findFirst({
        where: { organizationId: ctx.organizationId, id: ctx.memberId, userId: ctx.userId },
        select: { id: true },
      });
      if (!profile) return null;

      const allocations = await tx.allocation.findMany({
        where: { organizationId: ctx.organizationId, memberId: profile.id },
        select: {
          duesYear: true,
          amountMinor: true,
          currency: true,
          // The composite key (organization_id, transfer_id) keeps it in this Organization.
          transfer: { select: { id: true, transferDate: true, createdAt: true } },
        },
      });

      const groups = new Map<string, Group>();
      for (const allocation of allocations) {
        const code = currency(allocation.currency);
        let group = groups.get(allocation.transfer.id);
        if (!group) {
          group = {
            id: allocation.transfer.id,
            transferDate: allocation.transfer.transferDate,
            createdAt: allocation.transfer.createdAt,
            currency: code,
            years: [],
          };
          groups.set(group.id, group);
        } else if (group.currency !== code) {
          // A Settlement saves every Allocation in its Transfer's currency (#17).
          throw new PaymentHistoryError("dues.currency_mismatch");
        }
        group.years.push({ year: allocation.duesYear, amount: money(allocation.amountMinor) });
      }

      return [...groups.values()].sort(registerOrder).map((group) => {
        const years = group.years.toSorted((a, b) => a.year - b.year);
        return {
          transferDate: calendarDateFromDb(group.transferDate),
          currency: group.currency,
          total: sumMoney(years.map((year) => year.amount)),
          years,
        };
      });
    },
    { isolationLevel: "RepeatableRead" },
  );
}
