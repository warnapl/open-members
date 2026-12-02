import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import type { OrgContext } from "@/server/org-context";
import { safeErrorLabel } from "@/server/safe-error";
import { countUnsettledTransfers } from "../queries";
import { SETTLE_QUEUE_PATH, TRANSFERS_PATH } from "../routes";

/** The guard runs in the parent before this independently streamed read. */
export async function OutstandingTransfers({ ctx }: { ctx: OrgContext }) {
  let count: number;
  try {
    count = await countUnsettledTransfers(ctx);
  } catch (error) {
    // A label only, never the database message (no PII or input in logs).
    console.error({ event: "transfer.count_failed", error: safeErrorLabel(error) });
    return (
      <p role="alert" className="text-destructive">
        Nie udało się wczytać liczby nierozliczonych przelewów.
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      {count === 0 ? (
        <p>Brak nierozliczonych przelewów</p>
      ) : (
        <p className="flex flex-wrap items-baseline gap-3">
          <strong className="text-4xl font-semibold tracking-tight tabular-nums">{count}</strong>
          <span className="text-muted-foreground">do rozliczenia</span>
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {/* #87: the oldest unsettled Transfer opens, and the run goes on from there. */}
        {count === 0 ? null : (
          // A plain link to the resolver: see `settleQueueHref`.
          <a href={SETTLE_QUEUE_PATH} className={buttonVariants({ size: "lg" })}>
            Rozliczaj po kolei
          </a>
        )}
        <Link href={TRANSFERS_PATH} className={buttonVariants({ size: "lg", variant: "outline" })}>
          Przejdź do przelewów
        </Link>
      </div>
    </div>
  );
}
