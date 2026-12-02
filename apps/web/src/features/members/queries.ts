import "server-only";
import {
  duesLedger,
  summarizeDues,
  type CurrencyCode,
  type DuesLedger,
  type DuesYear,
  type Money,
} from "@open-members/core";
import type { MemberYearWindow } from "./year-window";
import { DuesDataError, loadMemberDues } from "@/features/dues/queries";
import { calendarDateFromDb } from "@/features/transfers/dates";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";

/** Members per page of the list (members-list spec, Q1; D35). */
export const MEMBERS_PAGE_SIZE = 50;

/** One row: only what the list shows (engineering standards, DTOs). No id, email or role. */
export interface MemberListRow {
  /** Unique in the Organization; also the row key. */
  membershipNumber: number;
  firstName: string;
  lastName: string;
  /** Fully paid years as unbroken runs, oldest first (R06, Q2). */
  paidYears: { from: number; to: number }[];
  /** Years with something allocated and something still due, oldest first (D33). */
  partialYears: { year: number; dueMinor: Money }[];
}

export interface MemberListPage {
  rows: MemberListRow[];
  /** After clamping. */
  page: number;
  /** At least 1. */
  pageCount: number;
  total: number;
  /** The Rate schedule's currency, for the amounts still due. */
  currency: CurrencyCode;
}

export interface MemberListRequest {
  page: number;
  window?: MemberYearWindow;
}

export type MatrixCell =
  { state: "notApplicable" | "paid" | "unpaid" | "future" } | { state: "partial"; dueMinor: Money };

export interface MatrixPage extends Omit<MemberListPage, "rows"> {
  window: MemberYearWindow;
  rows: (Pick<MemberListRow, "membershipNumber" | "firstName" | "lastName"> & {
    cells: MatrixCell[];
  })[];
}

function projectYear(ledger: DuesLedger, year: DuesYear, current: DuesYear): MatrixCell {
  if (year < ledger.startYear) return { state: "notApplicable" };
  const { due, allocated } = ledger.yearDues(year);
  if (due === 0) return { state: "paid" };
  if (allocated > 0) return { state: "partial", dueMinor: due };
  return { state: year <= current ? "unpaid" : "future" };
}

/**
 * One page of the Organization's members list (members-list spec, section 3): every Member
 * profile, whatever its role and whether or not it has an account (P6), sorted by last name,
 * first name and membership number with the database's collation (Q3, E8). The count, the
 * profiles, their Allocations and the Rates come from one snapshot, so a Settlement
 * committing meanwhile shows entirely or not at all (E1). A page after the last one shows
 * the last page. The years come from the core's `summarizeDues`; nothing here counts years.
 * Never add `"use cache"`: a Settlement must show on the next load.
 */
export function listMembers(
  ctx: OrgContext,
  request: { page: number; window: MemberYearWindow },
): Promise<MatrixPage>;
export function listMembers(
  ctx: OrgContext,
  request: { page: number; window?: undefined },
): Promise<MemberListPage>;
export function listMembers(
  ctx: OrgContext,
  request: MemberListRequest,
): Promise<MemberListPage | MatrixPage>;
export async function listMembers(
  ctx: OrgContext,
  request: MemberListRequest,
): Promise<MemberListPage | MatrixPage> {
  const organizationId = ctx.organizationId;
  return db.$transaction(
    async (tx) => {
      const total = await tx.memberProfile.count({ where: { organizationId } });
      const pageCount = Math.max(1, Math.ceil(total / MEMBERS_PAGE_SIZE));
      const page = Math.min(Math.max(1, Math.trunc(request.page) || 1), pageCount);

      const profiles = await tx.memberProfile.findMany({
        where: { organizationId },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { membershipNumber: "asc" }],
        skip: (page - 1) * MEMBERS_PAGE_SIZE,
        take: MEMBERS_PAGE_SIZE,
        select: {
          id: true,
          membershipNumber: true,
          firstName: true,
          lastName: true,
          duesStartDate: true,
        },
      });

      const { rates, dues } = await loadMemberDues(
        ctx,
        tx,
        profiles.map((profile) => ({
          id: profile.id,
          duesStartDate: calendarDateFromDb(profile.duesStartDate),
        })),
      );

      function memberDues(id: string) {
        const member = dues.get(id);
        if (!member) throw new Error("loadMemberDues left out a listed Member.");
        return member;
      }
      const paging = { page, pageCount, total, currency: rates.currency };
      const { window } = request;
      if (window) {
        const rows = profiles.map(({ id, membershipNumber, firstName, lastName }) => {
          const ledger = duesLedger(memberDues(id), rates);
          if (!ledger.ok) throw new DuesDataError(ledger.error);
          const cells = window.years.map((year) => projectYear(ledger.value, year, window.current));
          return { membershipNumber, firstName, lastName, cells };
        });
        return { ...paging, rows, window };
      }
      const rows = profiles.map((profile): MemberListRow => {
        const summary = summarizeDues(memberDues(profile.id), rates);
        // A code only, never a name or an amount (E3).
        if (!summary.ok) throw new DuesDataError(summary.error);
        return {
          membershipNumber: profile.membershipNumber,
          firstName: profile.firstName,
          lastName: profile.lastName,
          paidYears: summary.value.paid.map(({ from, to }) => ({ from, to })),
          partialYears: summary.value.partial.map(({ year, due }) => ({ year, dueMinor: due })),
        };
      });

      return { ...paging, rows };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
