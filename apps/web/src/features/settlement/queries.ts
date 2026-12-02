import "server-only";
import {
  currencyFromCode,
  lastAllocatableYear,
  memberId,
  moneyFromMinorUnits,
  normalizeNameText,
  rateSchedule,
  suggestSettlement,
  type CalendarDate,
  type CurrencyCode,
  type DuesYear,
  type MemberId,
  type Money,
  type RateStep,
  type SettledSender,
  type SuggestionOutcome,
  type SuggestionReason,
} from "@open-members/core";
import { z } from "zod";
import { compareProfiles, memberLabel } from "@/features/members/member-label";
import { calendarDateFromDb } from "@/features/transfers/dates";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { settleFormContext } from "./components/settle-form-state";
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

/** A suggested Member and why, in reason codes the page puts into words (#87, Q2). */
export interface SettleSuggestionCandidate {
  memberId: string;
  reasons: SuggestionReason[];
}

/** A filled-in Member: their reasons and the rows the form opens with (#87, Q3). */
export interface SettleSuggestionFill extends SettleSuggestionCandidate {
  rows: { year: DuesYear; amountMinor: Money }[];
}

/**
 * What the title and Sender suggest (#87). Member ids, reason codes and rows only: the
 * Sender history and the Members' names stay on the server (spec, Architecture › Web).
 */
export interface SettleSuggestion {
  outcome: SuggestionOutcome;
  candidates: SettleSuggestionCandidate[];
  /** `null` unless `outcome` is `filled`. */
  fill: SettleSuggestionFill[] | null;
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
      /** Every Member of the Organization (D54). */
      members: SettleMember[];
      /** The Members the title and Sender suggest, and the rows to fill in (D53). */
      suggestion: SettleSuggestion;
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

      profiles.sort(compareProfiles);
      const members = profiles.map((profile): SettleMember => ({
        id: profile.id,
        label: memberLabel(profile),
        duesStartDate: calendarDateFromDb(profile.duesStartDate),
        allocatedByYear: byMember.get(profile.id) ?? [],
      }));
      const lastYear = lastAllocatableYear(transfer.transferDate);
      // The form's own ledgers, so a filled-in row is exactly what the form would offer.
      const context = settleFormContext({ transfer, rates, lastYear, members });
      const suggestion = suggestSettlement(
        {
          title: transfer.title,
          sender: transfer.sender,
          amount: transfer.amountMinor,
          currency: transfer.currency,
        },
        profiles.map((profile) => ({
          id: memberId(profile.id),
          firstName: profile.firstName,
          lastName: profile.lastName,
        })),
        await senderHistory(tx, organizationId, transfer.sender),
        { currency: context.schedule.currency, ledger: (id) => context.ledger(id) },
        lastYear,
      );

      return {
        kind: "unsettled",
        transfer,
        cursor,
        queue: await settleQueueSummary(tx, organizationId, row),
        rates,
        lastYear,
        members,
        suggestion: {
          outcome: suggestion.outcome,
          candidates: suggestion.candidates.map((candidate) => ({
            memberId: candidate.memberId,
            reasons: [...candidate.reasons],
          })),
          fill:
            suggestion.fill?.map((entry) => ({
              memberId: entry.memberId,
              reasons: [...entry.reasons],
              rows: entry.rows.map((offer) => ({ year: offer.year, amountMinor: offer.amount })),
            })) ?? null,
        },
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/**
 * The settled Transfers of the Organization from the same Sender as `sender`, compared as
 * `normalizeNameText` compares them, with the Members each was settled to (#87). Read on
 * every load and never stored, sent to the client or logged (D14, D22).
 */
async function senderHistory(
  tx: Tx,
  organizationId: string,
  sender: string,
): Promise<SettledSender[]> {
  const key = normalizeNameText(sender);
  if (key === "") return [];
  // Distinct Senders first: one payer's many Transfers are compared once.
  const senders = await tx.transfer.groupBy({
    by: ["sender"],
    where: { organizationId, allocations: { some: {} } },
  });
  const same = senders
    .map((row) => row.sender)
    .filter((candidate) => normalizeNameText(candidate) === key);
  if (same.length === 0) return [];
  const allocations = await tx.allocation.findMany({
    where: { organizationId, transfer: { organizationId, sender: { in: same } } },
    select: { transferId: true, memberId: true, transfer: { select: { sender: true } } },
  });
  const byTransfer = new Map<string, SettledSender & { memberIds: MemberId[] }>();
  for (const allocation of allocations) {
    let entry = byTransfer.get(allocation.transferId);
    if (!entry) {
      entry = { sender: allocation.transfer.sender, memberIds: [] };
      byTransfer.set(allocation.transferId, entry);
    }
    entry.memberIds.push(memberId(allocation.memberId));
  }
  return [...byTransfer.values()];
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
