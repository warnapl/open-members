import "server-only";
import { summarizeDues, type CurrencyCode, type Money } from "@open-members/core";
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
export async function listMembers(
  ctx: OrgContext,
  request: MemberListRequest,
): Promise<MemberListPage> {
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

      const rows = profiles.map((profile): MemberListRow => {
        const member = dues.get(profile.id);
        if (!member) throw new Error("loadMemberDues left out a listed Member.");
        const summary = summarizeDues(member, rates);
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

      return { rows, page, pageCount, total, currency: rates.currency };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
