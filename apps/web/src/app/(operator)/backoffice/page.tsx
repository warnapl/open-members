import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MEMBERS_PATH } from "@/features/members/routes";
import { TRANSFERS_PATH } from "@/features/transfers/routes";
import { requireOperator } from "@/server/guards";

export const metadata: Metadata = { title: "Panel zarządu · Open Members" };

// Operator panel home: links to the Operator screens.
export default function OperatorHomePage() {
  return (
    <Suspense fallback={null}>
      <OperatorHome />
    </Suspense>
  );
}

async function OperatorHome() {
  await requireOperator();
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Panel zarządu</h1>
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
      <p>
        <Link href="/me" className="font-medium underline underline-offset-4">
          Mój panel
        </Link>
      </p>
    </>
  );
}
