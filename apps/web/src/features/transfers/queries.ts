import "server-only";
import {
  currencyFromCode,
  duesLedger,
  memberId,
  moneyFromMinorUnits,
  organizationId as toOrganizationId,
  rateSchedule,
  transferId as toTransferId,
  type Allocation,
  type CalendarDate,
  type CurrencyCode,
  type DuesYear,
  type MemberDues,
  type Money,
  type RateSchedule,
} from "@open-members/core";
import { z } from "zod";
import { compareProfiles, memberLabel } from "@/features/members/member-label";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { calendarDateFromDb } from "./dates";

export const TRANSFERS_PAGE_SIZE = 50;

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/** What the register's order needs to know about a Transfer. */
export interface RegisterKey {
  id: string;
  transferDate: Date;
  createdAt: Date;
}

/**
 * How many of the Organization's Transfers the register lists before this one: newest date
 * first, then newest creation, then the higher id (add-transfer spec, Q14). Shared by the
 * marked-row lookup and the deletion's redirect page (edit-transfer spec, section 4).
 */
export async function registerPosition(
  tx: Tx,
  organizationId: string,
  transfer: RegisterKey,
): Promise<number> {
  return tx.transfer.count({
    where: {
      organizationId,
      OR: [
        { transferDate: { gt: transfer.transferDate } },
        { transferDate: transfer.transferDate, createdAt: { gt: transfer.createdAt } },
        {
          transferDate: transfer.transferDate,
          createdAt: transfer.createdAt,
          id: { gt: transfer.id },
        },
      ],
    },
  });
}

/** The register page that holds the Transfer at this position. */
export function registerPageOf(position: number): number {
  return Math.floor(position / TRANSFERS_PAGE_SIZE) + 1;
}

/** One register row: only what the register shows (engineering standards, DTOs). */
export interface TransferRow {
  id: string;
  transferDate: CalendarDate;
  amountMinor: Money;
  currency: CurrencyCode;
  sender: string;
  title: string;
  /** True exactly when the Transfer has Allocations (settle-transfer spec, section 2). */
  settled: boolean;
}

export interface TransferPage {
  rows: TransferRow[];
  /** After clamping, or the page that holds the marked Transfer. */
  page: number;
  /** At least 1. */
  pageCount: number;
  total: number;
  /** Q16. The Transfers with no Allocations. */
  unsettledTotal: number;
  /** The requested `savedId` when it is a Transfer of this Organization, else null. */
  savedId: string | null;
  /** The requested `settledId`, handled as `savedId`; null whenever `savedId` was requested. */
  settledId: string | null;
  /**
   * The requested `correctedId`, handled as `savedId` (edit-transfer spec, section 5); null
   * whenever `savedId` or `settledId` was requested.
   */
  correctedId: string | null;
  /** The page shows the deleted notice (edit-transfer spec, section 5); no row is marked. */
  deleted: boolean;
  /**
   * The number an import saved, for its notice (import-csv spec, section 6), or null. It
   * repeats the redirect's count and is not checked against the database; no row is marked.
   */
  imported: number | null;
}

export interface TransferPageRequest {
  page: number;
  /** A well-formed UUID from `?saved=`. */
  savedId?: string;
  /** A well-formed UUID from `?settled=`. Ignored when `savedId` is given. */
  settledId?: string;
  /** A well-formed UUID from `?corrected=`. Ignored when `savedId` or `settledId` is given. */
  correctedId?: string;
  /** `?deleted=1`: only adds the notice. The parser drops every mark with it. */
  deleted?: true;
  /** `?imported=N`, 1 to 1000: only adds the notice. The parser drops every mark with it. */
  imported?: number;
}

/** The id marks in the order they are honoured: only the first one requested counts. */
const MARKS = ["saved", "settled", "corrected"] as const;
type MarkKind = (typeof MARKS)[number];

export function parseCurrency(code: string): CurrencyCode {
  const currency = currencyFromCode(code);
  // A well-formed code missing from the core's table: a configuration error (E18).
  if (!currency.ok) throw new Error(currency.error);
  return currency.value;
}

/** The currency new Transfers of the caller's Organization take (ADR-0004). */
export async function organizationCurrency(ctx: OrgContext): Promise<CurrencyCode> {
  const organization = await db.organization.findUnique({
    where: { id: ctx.organizationId },
    select: { currency: true },
  });
  if (!organization) throw new Error("org.not_configured");
  return parseCurrency(organization.currency);
}

function unsettledIn(ctx: OrgContext) {
  return { organizationId: ctx.organizationId, allocations: { none: {} } };
}

/** The Operator overview needs only the count, using the register's settlement predicate. */
export function countUnsettledTransfers(ctx: OrgContext): Promise<number> {
  return db.transfer.count({ where: unsettledIn(ctx) });
}

/**
 * One page of the Organization's Transfer register, newest date first. Counts and rows
 * come from one snapshot, so they agree within a response. A Transfer is settled exactly
 * when it has Allocations. With `savedId` (or, without it, `settledId`, then `correctedId`)
 * of a Transfer in this Organization, the page that holds it is returned instead of `page`;
 * any other id is ignored, and the answer is the same for another Organization's id as for
 * an unknown one (E19).
 */
export async function listTransfers(
  ctx: OrgContext,
  request: TransferPageRequest,
): Promise<TransferPage> {
  const organizationId = ctx.organizationId;
  // `saved` wins, then `settled`: a request naming several marks is handled as if it named
  // only the first.
  const ids: Record<MarkKind, string | undefined> = {
    saved: request.savedId,
    settled: request.settledId,
    corrected: request.correctedId,
  };
  const markedKind = MARKS.find((kind) => ids[kind]) ?? null;
  const markedId = markedKind ? ids[markedKind] : undefined;
  return db.$transaction(
    async (tx) => {
      const total = await tx.transfer.count({ where: { organizationId } });
      // The same derivation as each row's `settled` below (Q16).
      const unsettledTotal = await tx.transfer.count({
        where: unsettledIn(ctx),
      });
      const pageCount = Math.max(1, Math.ceil(total / TRANSFERS_PAGE_SIZE));

      const marked = markedId
        ? await tx.transfer.findFirst({
            where: { organizationId, id: markedId },
            select: { id: true, transferDate: true, createdAt: true },
          })
        : null;

      let page: number;
      if (marked) {
        page = registerPageOf(await registerPosition(tx, organizationId, marked));
      } else {
        page = Math.min(Math.max(1, Math.trunc(request.page) || 1), pageCount);
      }

      const rows = await tx.transfer.findMany({
        where: { organizationId },
        orderBy: [{ transferDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * TRANSFERS_PAGE_SIZE,
        take: TRANSFERS_PAGE_SIZE,
        select: {
          id: true,
          transferDate: true,
          amountMinor: true,
          currency: true,
          sender: true,
          title: true,
          _count: { select: { allocations: true } },
        },
      });

      return {
        rows: rows.map((row) => {
          // The column's CHECK keeps every amount a positive safe integer.
          const amount = moneyFromMinorUnits(Number(row.amountMinor));
          if (!amount.ok) throw new Error(amount.error);
          return {
            id: row.id,
            transferDate: calendarDateFromDb(row.transferDate),
            amountMinor: amount.value,
            currency: parseCurrency(row.currency),
            sender: row.sender,
            title: row.title,
            settled: row._count.allocations > 0,
          };
        }),
        page,
        pageCount,
        total,
        unsettledTotal,
        savedId: markedKind === "saved" ? (marked?.id ?? null) : null,
        settledId: markedKind === "settled" ? (marked?.id ?? null) : null,
        correctedId: markedKind === "corrected" ? (marked?.id ?? null) : null,
        deleted: request.deleted === true,
        imported: request.imported ?? null,
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

/** A Transfer as the edit and delete pages show it (edit-transfer spec, section 3). */
export interface TransferForEdit {
  id: string;
  /** Sent back with the correction or deletion, so a Transfer changed since is refused. */
  version: number;
  transferDate: CalendarDate;
  amountMinor: Money;
  /** The stored currency; the amount label and a correction use it (ADR-0004). */
  currency: CurrencyCode;
  sender: string;
  title: string;
  /** True exactly when the Transfer has Allocations. */
  settled: boolean;
}

const transferIdSchema = z.uuid();

/** The Transfer's id, lower-cased, or null for a malformed one. */
export function parseTransferId(transferId: string): string | null {
  const id = transferIdSchema.safeParse(transferId);
  return id.success ? id.data.toLowerCase() : null;
}

function money(minorUnits: bigint): Money {
  // The column's CHECK keeps every amount a positive safe integer.
  const amount = moneyFromMinorUnits(Number(minorUnits));
  if (!amount.ok) throw new Error(amount.error);
  return amount.value;
}

/** The columns `toTransferForEdit` reads. */
export const TRANSFER_FOR_EDIT_SELECT = {
  id: true,
  version: true,
  transferDate: true,
  amountMinor: true,
  currency: true,
  sender: true,
  title: true,
  _count: { select: { allocations: true } },
} as const;

interface TransferForEditRow {
  id: string;
  version: number;
  transferDate: Date;
  amountMinor: bigint;
  currency: string;
  sender: string;
  title: string;
  _count: { allocations: number };
}

export function toTransferForEdit(row: TransferForEditRow): TransferForEdit {
  return {
    id: row.id,
    version: row.version,
    transferDate: calendarDateFromDb(row.transferDate),
    amountMinor: money(row.amountMinor),
    currency: parseCurrency(row.currency),
    sender: row.sender,
    title: row.title,
    settled: row._count.allocations > 0,
  };
}

/**
 * One Transfer of the caller's Organization for the edit page, looked up by
 * `(organizationId, id)`. Returns `null` for a malformed or unknown id and for another
 * Organization's Transfer alike, so the page answers all three with `notFound()`.
 */
export async function getTransferForEdit(
  ctx: OrgContext,
  transferId: string,
): Promise<TransferForEdit | null> {
  const id = parseTransferId(transferId);
  if (!id) return null;
  const row = await db.transfer.findFirst({
    where: { organizationId: ctx.organizationId, id },
    select: TRANSFER_FOR_EDIT_SELECT,
  });
  return row ? toTransferForEdit(row) : null;
}

/** One Allocation the deletion removes (Q2). */
export interface DeletedAllocation {
  /** „Nowak Ewa (#0001)”, as the settle form's picker. */
  memberLabel: string;
  duesYear: DuesYear;
  amountMinor: Money;
}

/** One dues year of this Transfer for one Member: what it owes before and after (Q2). */
export interface ReopenedYear {
  year: DuesYear;
  dueBeforeMinor: Money;
  dueAfterMinor: Money;
}

/** One affected Member's dues before and after the deletion (Q2). */
export interface AffectedMember {
  label: string;
  paidThroughNow: CalendarDate | null;
  paidThroughAfter: CalendarDate | null;
  /** The years this Transfer paid for the Member, oldest first. */
  years: ReopenedYear[];
}

/** What the deletion confirmation shows (edit-transfer spec, section 3). */
export interface TransferDeletion {
  transfer: TransferForEdit;
  /** By Member, then year; empty when the Transfer is unsettled. */
  allocations: DeletedAllocation[];
  /** As the settle form's picker sorts them; empty when the Transfer is unsettled. */
  members: AffectedMember[];
}

function dbDuesYear(year: number): DuesYear {
  // The column's CHECK keeps it within the core's range.
  return year as DuesYear;
}

async function readRateSchedule(tx: Tx, organizationId: string): Promise<RateSchedule> {
  const rows = await tx.duesRate.findMany({
    where: { organizationId },
    select: { validFrom: true, amountMinor: true, currency: true },
  });
  const schedule = rateSchedule(
    rows.map((row) => ({
      validFrom: calendarDateFromDb(row.validFrom),
      rate: money(row.amountMinor),
      currency: parseCurrency(row.currency),
    })),
  );
  // A configuration error: the page shows the error boundary (settle-transfer spec, section 3).
  if (!schedule.ok) throw new Error(schedule.error);
  return schedule.value;
}

/**
 * The deletion confirmation of one Transfer of the caller's Organization, looked up by
 * `(organizationId, id)`; `null` for a malformed or unknown id and for another
 * Organization's Transfer alike. For a settled Transfer it also lists the Allocations that
 * go and, per affected Member, the paid-through date and each of this Transfer's years'
 * amount due, computed by the core's ledger with and without this Transfer's Allocations.
 * One snapshot, so the Transfer, its Allocations and the ledger inputs agree. An unsettled
 * Transfer reads no Rates. Nothing is stored (Q2).
 */
export async function getTransferDeletion(
  ctx: OrgContext,
  transferId: string,
): Promise<TransferDeletion | null> {
  const id = parseTransferId(transferId);
  if (!id) return null;
  const organizationId = ctx.organizationId;

  return db.$transaction(
    async (tx): Promise<TransferDeletion | null> => {
      const row = await tx.transfer.findFirst({
        where: { organizationId, id },
        select: TRANSFER_FOR_EDIT_SELECT,
      });
      if (!row) return null;
      const transfer = toTransferForEdit(row);
      if (!transfer.settled) return { transfer, allocations: [], members: [] };

      const own = await tx.allocation.findMany({
        where: { organizationId, transferId: id },
        select: {
          memberId: true,
          duesYear: true,
          amountMinor: true,
          member: { select: { firstName: true, lastName: true, membershipNumber: true } },
        },
      });
      const memberIds = [...new Set(own.map((allocation) => allocation.memberId))];
      const profiles = await tx.memberProfile.findMany({
        where: { organizationId, id: { in: memberIds } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          membershipNumber: true,
          duesStartDate: true,
        },
      });
      // Every Allocation of the affected Members, from every Transfer: the ledger needs them.
      const saved = await tx.allocation.findMany({
        where: { organizationId, memberId: { in: memberIds } },
        select: {
          transferId: true,
          memberId: true,
          duesYear: true,
          amountMinor: true,
          currency: true,
          rateMinor: true,
        },
      });
      const schedule = await readRateSchedule(tx, organizationId);

      const allocations = own
        .sort(
          (left, right) =>
            compareProfiles(left.member, right.member) || left.duesYear - right.duesYear,
        )
        .map((allocation) => ({
          memberLabel: memberLabel(allocation.member),
          duesYear: dbDuesYear(allocation.duesYear),
          amountMinor: money(allocation.amountMinor),
        }));

      const members = profiles.sort(compareProfiles).map((profile): AffectedMember => {
        const all = saved
          .filter((allocation) => allocation.memberId === profile.id)
          .map((allocation): Allocation => ({
            transferId: toTransferId(allocation.transferId),
            memberId: memberId(allocation.memberId),
            duesYear: dbDuesYear(allocation.duesYear),
            amount: money(allocation.amountMinor),
            currency: parseCurrency(allocation.currency),
            rate: money(allocation.rateMinor),
          }));
        const dues = (allocationsOfMember: readonly Allocation[]) => {
          const member: MemberDues = {
            memberId: memberId(profile.id),
            organizationId: toOrganizationId(organizationId),
            duesStartDate: calendarDateFromDb(profile.duesStartDate),
            allocations: allocationsOfMember,
          };
          const ledger = duesLedger(member, schedule);
          if (!ledger.ok) throw new Error(ledger.error);
          return ledger.value;
        };
        const before = dues(all);
        const after = dues(all.filter((allocation) => allocation.transferId !== id));
        const years = [
          ...new Set(
            own
              .filter((allocation) => allocation.memberId === profile.id)
              .map((allocation) => dbDuesYear(allocation.duesYear)),
          ),
        ].sort((left, right) => left - right);
        return {
          label: memberLabel(profile),
          paidThroughNow: before.paidThrough,
          paidThroughAfter: after.paidThrough,
          years: years.map((year) => ({
            year,
            dueBeforeMinor: before.yearDues(year).due,
            dueAfterMinor: after.yearDues(year).due,
          })),
        };
      });

      return { transfer, allocations, members };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
