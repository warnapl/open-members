import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireOperator } from "@/server/guards";

export const metadata: Metadata = { title: "Panel zarządu · Open Members" };

// Operator panel home: empty until the Operator stories (#22 and later) fill it.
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
        <Link href="/me" className="font-medium underline underline-offset-4">
          Mój panel
        </Link>
      </p>
    </>
  );
}
