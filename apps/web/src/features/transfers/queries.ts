import "server-only";
import {
  currencyFromCode,
  moneyFromMinorUnits,
  type CalendarDate,
  type CurrencyCode,
  type Money,
} from "@open-members/core";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { calendarDateFromDb } from "./dates";

export const TRANSFERS_PAGE_SIZE = 50;

/** One register row: only what the register shows (engineering standards, DTOs). */
export interface TransferRow {
  id: string;
  transferDate: CalendarDate;
  amountMinor: Money;
  currency: CurrencyCode;
  sender: string;
  title: string;
  /** False until #17 derives it from Allocations (Q1). */
  settled: boolean;
}

export interface TransferPage {
  rows: TransferRow[];
  /** After clamping, or the page that holds `savedId`. */
  page: number;
  /** At least 1. */
  pageCount: number;
  total: number;
  /** Q16. Equals `total` until #17 derives the settled state from Allocations. */
  unsettledTotal: number;
  /** The requested `savedId` when it is a Transfer of this Organization, else null. */
  savedId: string | null;
}

export interface TransferPageRequest {
  page: number;
  /** A well-formed UUID from `?saved=`. */
  savedId?: string;
}

function parseCurrency(code: string): CurrencyCode {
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

/**
 * One page of the Organization's Transfer register, newest date first. Counts and rows
 * come from one snapshot, so they agree within a response. With `savedId` of a Transfer
 * in this Organization, the page that holds it is returned instead of `page`; any other
 * id is ignored, and the answer is the same for another Organization's id as for an
 * unknown one (E19).
 */
export async function listTransfers(
  ctx: OrgContext,
  request: TransferPageRequest,
): Promise<TransferPage> {
  const organizationId = ctx.organizationId;
  return db.$transaction(
    async (tx) => {
      const total = await tx.transfer.count({ where: { organizationId } });
      // #17 replaces this with the same derivation as `settled`, in this query (Q16).
      const unsettledTotal = total;
      const pageCount = Math.max(1, Math.ceil(total / TRANSFERS_PAGE_SIZE));

      const saved = request.savedId
        ? await tx.transfer.findFirst({
            where: { organizationId, id: request.savedId },
            select: { id: true, transferDate: true, createdAt: true },
          })
        : null;

      let page: number;
      if (saved) {
        // Transfers listed before the saved one, in the register's order below.
        const before = await tx.transfer.count({
          where: {
            organizationId,
            OR: [
              { transferDate: { gt: saved.transferDate } },
              { transferDate: saved.transferDate, createdAt: { gt: saved.createdAt } },
              {
                transferDate: saved.transferDate,
                createdAt: saved.createdAt,
                id: { gt: saved.id },
              },
            ],
          },
        });
        page = Math.floor(before / TRANSFERS_PAGE_SIZE) + 1;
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
            // #17 derives this from Allocations in this query (Q1). Nothing settles yet.
            settled: false,
          };
        }),
        page,
        pageCount,
        total,
        unsettledTotal,
        savedId: saved?.id ?? null,
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
