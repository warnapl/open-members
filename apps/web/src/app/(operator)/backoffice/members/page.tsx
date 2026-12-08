import type { Metadata } from "next";
import { Suspense } from "react";
import { MembersList } from "@/features/members/components/members-list";
import { parseMembersPageParams } from "@/features/members/page-params";
import { listMembers } from "@/features/members/queries";
import { requirePermission } from "@/server/guards";

export const metadata: Metadata = { title: "Członkowie · Open Members" };

// „Członkowie”: every Member of the Organization with their paid dues years, 50 per page,
// sorted by last name (members-list spec, section 5). Every request-time read (the guard,
// the search params, the database) happens inside the boundary, because Cache Components is
// on. Nothing renders before the guard.
export default function MembersPage({ searchParams }: PageProps<"/backoffice/members">) {
  return (
    <Suspense fallback={null}>
      <Members searchParams={searchParams} />
    </Suspense>
  );
}

async function Members({ searchParams }: Pick<PageProps<"/backoffice/members">, "searchParams">) {
  const ctx = await requirePermission("members.view");
  const list = await listMembers(ctx, parseMembersPageParams(await searchParams));
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Członkowie</h1>
      <MembersList list={list} />
    </>
  );
}
