import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { MEMBERS_PATH } from "@/features/members/routes";
import { OutstandingTransfers } from "@/features/transfers/components/outstanding-transfers";
import { NEW_TRANSFER_PATH, TRANSFER_IMPORT_PATH } from "@/features/transfers/routes";
import { requirePermission } from "@/server/guards";

export const metadata: Metadata = { title: "Zaplecze · Open Members" };

export default function OperatorHomePage() {
  return (
    <Suspense fallback={null}>
      <OperatorHome />
    </Suspense>
  );
}

async function OperatorHome() {
  const ctx = await requirePermission("transfers.view");
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Zaplecze</h1>
      <section
        aria-labelledby="outstanding-title"
        className="grid w-full gap-4 rounded-xl border bg-card p-4 sm:p-6"
      >
        <h2 id="outstanding-title" className="text-lg font-semibold">
          Nierozliczone przelewy
        </h2>
        <Suspense fallback={<p role="status">Wczytywanie liczby nierozliczonych przelewów…</p>}>
          <OutstandingTransfers ctx={ctx} />
        </Suspense>
      </section>
      <section aria-labelledby="shortcuts-title" className="grid w-full gap-4">
        <h2 id="shortcuts-title" className="text-lg font-semibold">
          Skróty
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              [MEMBERS_PATH, "Członkowie"],
              [NEW_TRANSFER_PATH, "Dodaj przelew"],
              [TRANSFER_IMPORT_PATH, "Importuj z pliku CSV"],
            ] as const
          ).map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className={buttonVariants({
                variant: "outline",
                className: "min-h-14 justify-start whitespace-normal px-4",
              })}
            >
              {label}
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
