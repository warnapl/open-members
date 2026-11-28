import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MEMBERS_PATH } from "@/features/members/routes";
import { TRANSFERS_PATH } from "@/features/transfers/routes";
import { requireOperator } from "@/server/guards";
import { hasRole } from "@/server/org-context";

export const metadata: Metadata = { title: "Zaplecze · Open Members" };

// Operator panel home: links to the Operator screens.
export default function OperatorHomePage() {
  return (
    <Suspense fallback={null}>
      <OperatorHome />
    </Suspense>
  );
}

async function OperatorHome() {
  const ctx = await requireOperator();
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Zaplecze</h1>
      <p>
        <Link href={MEMBERS_PATH} className="font-medium underline underline-offset-4">
          Członkowie
        </Link>
      </p>
      <p>
        <Link href={TRANSFERS_PATH} className="font-medium underline underline-offset-4">
          Przelewy
        </Link>
      </p>
      {/* Only an Operator who is also a Member has a Member panel (D37). */}
      {hasRole(ctx, "member") && (
        <p>
          <Link href="/me" className="font-medium underline underline-offset-4">
            Mój panel
          </Link>
        </p>
      )}
    </>
  );
}
