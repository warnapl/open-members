import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { formatCalendarDate } from "@/features/dates/format";
import { formatMoney } from "@/features/money/format";
import { TransferDetails } from "@/features/transfers/components/transfer-details";
import {
  SETTLE_QUEUE_PATH,
  settleHref,
  settleQueueHref,
  TRANSFERS_PATH,
} from "@/features/transfers/routes";
import type { SettledAllocation, SettleQueue, SettleQueueItem, SettleTransfer } from "../queries";
import { QueuePaneScroll } from "./queue-pane-scroll";

// The settle page's read-only parts (settle-transfer spec, section 5). Server Components;
// the page loads the data.

export const ARRIVAL_NOTICE =
  "Przelew został zapisany jako nierozliczony. Rozlicz go teraz albo wróć do niego później.";

/** P11: shown when the Operator arrives from „Zapisz i rozlicz”. */
export function SettleArrivalNotice() {
  return (
    <p
      role="status"
      className="w-full max-w-2xl rounded-2xl border border-success/50 px-3 py-2 text-sm text-success"
    >
      {ARRIVAL_NOTICE}
    </p>
  );
}

export const SETTLED_PREVIOUS_NOTICE = "Poprzedni przelew został rozliczony.";

/**
 * #87: shown after „Zapisz i przejdź do następnego” saved the previous Transfer. Fixed text
 * that reads no id, so a forged `?settled=1` reveals nothing (spec, API Contracts).
 */
export function SettledPreviousNotice() {
  return (
    <p
      role="status"
      className="w-full max-w-2xl rounded-2xl border border-success/50 px-3 py-2 text-sm text-success"
    >
      {SETTLED_PREVIOUS_NOTICE}
    </p>
  );
}

/**
 * #87: the end of the settle queue. With nothing unsettled, the way back to „Zaplecze”;
 * otherwise how many wait earlier in order, with a new run from the oldest.
 */
export function SettleQueueDone({ unsettled }: { unsettled: number }) {
  return (
    <section className="flex w-full max-w-2xl flex-col items-start gap-4 rounded-xl border bg-card p-4 sm:p-6">
      {unsettled === 0 ? (
        <>
          <p>Wszystkie przelewy są rozliczone.</p>
          <Link href="/backoffice" className={buttonVariants({ size: "lg" })}>
            Wróć do Zaplecza
          </Link>
        </>
      ) : (
        <>
          <p>
            Do końca listy nie ma już przelewów do rozliczenia. Nierozliczone wcześniej:{" "}
            <strong className="tabular-nums">{unsettled}</strong>.
          </p>
          <div className="flex flex-wrap gap-3">
            {/* A plain link to the resolver (#87): see `settleQueueHref`. */}
            <a href={SETTLE_QUEUE_PATH} className={buttonVariants({ size: "lg" })}>
              Zacznij od najstarszego
            </a>
            <Link
              href={TRANSFERS_PATH}
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              Wróć do rejestru
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

/** „Przelew 3 z 7 nierozliczonych”: this Transfer's place among the unsettled ones (#87). */
export function queueProgressText(queue: SettleQueue): string {
  return `Przelew ${queue.earlier + 1} z ${queue.unsettledTotal} nierozliczonych`;
}

/**
 * #87, at every width: the progress line and, while unsettled Transfers come earlier in
 * order, how many with a new run from the oldest. Once a run started from the oldest, those
 * are the Transfers it skipped.
 */
export function SettleQueueProgress({ queue }: { queue: SettleQueue }) {
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg bg-muted px-4 py-3 text-sm">
      <p className="font-semibold tabular-nums">{queueProgressText(queue)}</p>
      {queue.earlier > 0 ? (
        <p className="tabular-nums">
          Wcześniej na liście: {queue.earlier} ·{" "}
          <a href={SETTLE_QUEUE_PATH} className="font-medium underline underline-offset-4">
            Zacznij od najstarszego
          </a>
        </p>
      ) : null}
    </div>
  );
}

function QueueItemText({ item }: { item: SettleQueueItem | SettleTransfer }) {
  return (
    <>
      <span className="flex justify-between gap-2 tabular-nums">
        <span>{formatCalendarDate(item.transferDate)}</span>
        <span className="font-semibold whitespace-nowrap">
          {formatMoney(item.amountMinor, item.currency)}
        </span>
      </span>
      <span className="block truncate font-medium" title={item.sender}>
        {item.sender}
      </span>
      <span className="block truncate text-muted-foreground" title={item.title}>
        {item.title}
      </span>
    </>
  );
}

function QueueLink({ item }: { item: SettleQueueItem }) {
  return (
    <li>
      <Link
        href={settleHref(item.id)}
        className="block px-4 py-3 hover:bg-muted focus-visible:bg-muted"
      >
        <QueueItemText item={item} />
      </Link>
    </li>
  );
}

const QUEUE_NOTE = "px-4 py-3 text-muted-foreground tabular-nums";

/**
 * #87, Q6: „Do rozliczenia” beside the form from `lg`: every unsettled Transfer in queue order
 * as links, the open one highlighted (product owner, 2026-12-01, on PR #100), so the one the
 * Operator left stays in the list. Past `QUEUE_PANE_SIDE` on a side, a count stands in for the
 * rest. The list scrolls inside the pane, which stays in view. Senders show only to Operators,
 * who see them in the register.
 */
export function SettleQueuePane({
  transfer,
  queue,
}: {
  transfer: SettleTransfer;
  queue: SettleQueue;
}) {
  const moreBefore = queue.earlier - queue.previous.length;
  const moreAfter = queue.unsettledTotal - queue.earlier - 1 - queue.upcoming.length;
  return (
    <nav
      aria-labelledby="queue-title"
      className="flex flex-col self-start overflow-hidden rounded-xl border bg-card text-sm max-lg:hidden lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)]"
    >
      <h2 id="queue-title" className="border-b px-4 py-3 font-semibold">
        Do rozliczenia
      </h2>
      <QueuePaneScroll className="min-h-0 divide-y overflow-y-auto overscroll-contain">
        {moreBefore > 0 ? <p className={QUEUE_NOTE}>Wcześniej jeszcze: {moreBefore}</p> : null}
        <ol className="divide-y">
          {queue.previous.map((item) => (
            <QueueLink key={item.id} item={item} />
          ))}
          <li aria-current="page" className="border-l-4 border-l-primary bg-muted px-3 py-3">
            <QueueItemText item={transfer} />
          </li>
          {queue.upcoming.map((item) => (
            <QueueLink key={item.id} item={item} />
          ))}
        </ol>
        {moreAfter > 0 ? <p className={QUEUE_NOTE}>Dalej jeszcze: {moreAfter}</p> : null}
        {queue.upcoming.length === 0 ? (
          <p className={QUEUE_NOTE}>To ostatni przelew na liście.</p>
        ) : null}
      </QueuePaneScroll>
    </nav>
  );
}

/** Q6: what the treasurer matches by, as the edit and delete pages show it too. */
export function SettleTransferDetails({ transfer }: { transfer: SettleTransfer }) {
  return <TransferDetails transfer={transfer} />;
}

/** Q8, P14: a settled Transfer's Allocations, read only, with no way to settle it again. */
export function SettledTransferView({
  transfer,
  cursor,
  allocations,
}: {
  transfer: SettleTransfer;
  /** This Transfer's queue cursor: „Przejdź do następnego” opens the one after it (#87). */
  cursor: string;
  allocations: readonly SettledAllocation[];
}) {
  return (
    <div className="flex w-full flex-col items-start gap-4">
      <p
        role="status"
        className="w-full max-w-2xl rounded-2xl border border-success/50 px-3 py-2 text-sm text-success"
      >
        Ten przelew jest już rozliczony.
      </p>
      <SettleTransferDetails transfer={transfer} />
      <div className="w-full max-w-2xl overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[24rem] text-sm">
          <caption className="sr-only">Przypisania przelewu</caption>
          <thead className="bg-muted text-left">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">
                Członek
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Rok
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Kwota
              </th>
            </tr>
          </thead>
          <tbody>
            {allocations.map((allocation) => (
              <tr key={`${allocation.memberLabel}-${allocation.duesYear}`} className="border-t">
                <td className="px-3 py-2">{allocation.memberLabel}</td>
                <td className="px-3 py-2 tabular-nums">{allocation.duesYear}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                  {formatMoney(allocation.amountMinor, transfer.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-3">
        <a href={settleQueueHref(cursor)} className={buttonVariants({ size: "lg" })}>
          Przejdź do następnego
        </a>
        <Link href={TRANSFERS_PATH} className={buttonVariants({ size: "lg", variant: "outline" })}>
          Wróć do rejestru
        </Link>
      </div>
    </div>
  );
}
