import "server-only";
import {
  currencyFromCode,
  lastAllocatableYear,
  moneyFromMinorUnits,
  rateSchedule,
  type CalendarDate,
  type CurrencyCode,
  type DuesYear,
  type Money,
  type RateStep,
} from "@open-members/core";
import { z } from "zod";
import { compareProfiles, memberLabel } from "@/features/members/member-label";
import { calendarDateFromDb } from "@/features/transfers/dates";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import {
  countUnsettled,
  nextUnsettledAfter,
  queueCursorOf,
  queueKeyOf,
  settleQueueSummary,
  type SettleQueue,
} from "./queue";
import { parseQueueCursor } from "./queue-cursor";

export type { SettleQueue, SettleQueueItem } from "./queue";

/** The Transfer as the settle screen shows it (settle-transfer spec, Q6). */
export interface SettleTransfer {
  id: string;
  /** Sent back with the Settlement, so a Transfer changed since the form loaded is refused. */
  version: number;
  transferDate: CalendarDate;
  amountMinor: Money;
  currency: CurrencyCode;
  sender: string;
  title: string;
}

/** One Member in the picker, with what the form needs to compute their dues (P13). */
export interface SettleMember {
  id: string;
  /** „Nowak Ewa (#0001)” (P03). */
  label: string;
  /** Q3. */
  duesStartDate: CalendarDate;
  /**
   * The Member's Allocations summed per year over every Transfer, oldest first, with the
   * year's stored Rate (the largest, while Rates never change; the Rate-change story decides).
   */
  allocatedByYear: [year: number, amountMinor: number, rateMinor: number][];
}

/** One saved Allocation of a settled Transfer (Q8). */
export interface SettledAllocation {
  memberLabel: string;
  duesYear: number;
  amountMinor: Money;
}

export type SettleForm =
  | {
      kind: "unsettled";
      transfer: SettleTransfer;
      /** This Transfer's queue cursor: „Pomiń” and „Przejdź do następnego” go on after it. */
      cursor: string;
      /** Where this Transfer stands among the unsettled ones (#87). */
      queue: SettleQueue;
      /** The Organization's `dues_rates` rows (Q2). */
      rates: RateStep[];
      /** The newest year this Transfer may pay for (P10). */
      lastYear: DuesYear;
      /** Every Member of the Organization (D15, D17). */
      members: SettleMember[];
    }
  | {
      kind: "settled";
      transfer: SettleTransfer;
      /** This Transfer's queue cursor, for „Przejdź do następnego” (#87). */
      cursor: string;
      allocations: SettledAllocation[];
    };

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

const transferIdSchema = z.uuid();

/**
 * Everything the settle screen of one Transfer needs, read in one snapshot and filtered by
 * the caller's Organization everywhere. Returns `null` for a malformed or unknown id and for
 * another Organization's Transfer alike, so the page answers both with `notFound()`. An
 * Organization whose Rate rows do not form a schedule throws its `rates.*` code: the page
 * shows the error boundary (spec, section 3).
 */
export async function getSettleForm(
  ctx: OrgContext,
  transferId: string,
): Promise<SettleForm | null> {
  const id = transferIdSchema.safeParse(transferId);
  if (!id.success) return null;
  const organizationId = ctx.organizationId;

  return db.$transaction(
    async (tx): Promise<SettleForm | null> => {
      const row = await tx.transfer.findFirst({
        where: { organizationId, id: id.data.toLowerCase() },
        select: {
          id: true,
          version: true,
          transferDate: true,
          amountMinor: true,
          currency: true,
          sender: true,
          title: true,
          createdAt: true,
        },
      });
      if (!row) return null;
      const cursor = queueCursorOf(row);
      const transfer: SettleTransfer = {
        id: row.id,
        version: row.version,
        transferDate: calendarDateFromDb(row.transferDate),
        amountMinor: money(row.amountMinor),
        currency: currency(row.currency),
        sender: row.sender,
        title: row.title,
      };

      const saved = await tx.allocation.findMany({
        where: { organizationId, transferId: row.id },
        select: {
          duesYear: true,
          amountMinor: true,
          member: { select: { firstName: true, lastName: true, membershipNumber: true } },
        },
      });
      if (saved.length > 0) {
        const allocations = saved
          .sort(
            (left, right) =>
              compareProfiles(left.member, right.member) || left.duesYear - right.duesYear,
          )
          .map((allocation) => ({
            memberLabel: memberLabel(allocation.member),
            duesYear: allocation.duesYear,
            amountMinor: money(allocation.amountMinor),
          }));
        return { kind: "settled", transfer, cursor, allocations };
      }

      const rateRows = await tx.duesRate.findMany({
        where: { organizationId },
        orderBy: { validFrom: "asc" },
        select: { validFrom: true, amountMinor: true, currency: true },
      });
      const rates: RateStep[] = rateRows.map((rate) => ({
        validFrom: calendarDateFromDb(rate.validFrom),
        rate: money(rate.amountMinor),
        currency: currency(rate.currency),
      }));
      // Checked here so a broken configuration fails the page, not the Operator's typing.
      const schedule = rateSchedule(rates);
      if (!schedule.ok) throw new Error(schedule.error);

      const profiles = await tx.memberProfile.findMany({
        where: { organizationId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          membershipNumber: true,
          duesStartDate: true,
        },
      });
      const sums = await tx.allocation.groupBy({
        by: ["memberId", "duesYear"],
        where: { organizationId },
        _sum: { amountMinor: true },
        _max: { rateMinor: true },
        orderBy: [{ memberId: "asc" }, { duesYear: "asc" }],
      });
      const byMember = new Map<string, [number, number, number][]>();
      for (const sum of sums) {
        const years = byMember.get(sum.memberId) ?? [];
        years.push([sum.duesYear, Number(sum._sum.amountMinor), Number(sum._max.rateMinor)]);
        byMember.set(sum.memberId, years);
      }

      const members = profiles.sort(compareProfiles).map((profile): SettleMember => ({
        id: profile.id,
        label: memberLabel(profile),
        duesStartDate: calendarDateFromDb(profile.duesStartDate),
        allocatedByYear: byMember.get(profile.id) ?? [],
      }));

      return {
        kind: "unsettled",
        transfer,
        cursor,
        queue: await settleQueueSummary(tx, organizationId, row),
        rates,
        lastYear: lastAllocatableYear(transfer.transferDate),
        members,
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

/** What the settle queue's resolver does next (#87). */
export type SettleQueueStep =
  | { kind: "next"; transferId: string }
  /** No unsettled Transfer after the cursor; `unsettled` still waiting earlier in order. */
  | { kind: "done"; unsettled: number };

/**
 * The next unsettled Transfer of the caller's Organization after the cursor in `after`, or
 * the oldest when `after` is missing or malformed (spec, Architecture › Web). The cursor is
 * never looked up: one from another Organization or of a deleted Transfer only positions the
 * run inside this Organization's queue. Without a next Transfer, the number still unsettled,
 * read in the same snapshot.
 */
export async function resolveSettleQueue(
  ctx: OrgContext,
  after: string | undefined,
): Promise<SettleQueueStep> {
  const cursor = parseQueueCursor(after);
  const organizationId = ctx.organizationId;
  return db.$transaction(
    async (tx): Promise<SettleQueueStep> => {
      const next = await nextUnsettledAfter(tx, organizationId, cursor && queueKeyOf(cursor));
      if (next) return { kind: "next", transferId: next };
      return { kind: "done", unsettled: await countUnsettled(tx, organizationId) };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
