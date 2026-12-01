import "server-only";
import {
  currencyFromCode,
  moneyFromMinorUnits,
  type CalendarDate,
  type CurrencyCode,
  type Money,
} from "@open-members/core";
import { calendarDateFromDb } from "@/features/transfers/dates";
import type { db } from "@/server/db";
import { formatQueueCursor, type QueueCursor } from "./queue-cursor";

// The settle queue (#87 spec, Architecture › Web): the Organization's unsettled Transfers in
// the order `(transferDate, createdAt, id)` ascending (Q4). Every read here takes the caller's
// Organization and filters by it.

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/**
 * How many unsettled Transfers the queue pane lists on each side of the open one. The pane
 * shows the whole queue (product owner, 2026-12-01, on PR #100), so a Transfer the Operator
 * left stays in it; the bound only keeps one page's read finite for a very large backlog.
 */
export const QUEUE_PANE_SIDE = 100;

/** What the queue order needs to know about a Transfer. */
export interface QueueKey {
  id: string;
  transferDate: Date;
  createdAt: Date;
}

/** One waiting Transfer in the queue pane. */
export interface SettleQueueItem {
  id: string;
  transferDate: CalendarDate;
  amountMinor: Money;
  currency: CurrencyCode;
  sender: string;
  title: string;
}

/** Where the settle screen's Transfer stands in the queue. */
export interface SettleQueue {
  /** The unsettled Transfers of the Organization, this one included. */
  unsettledTotal: number;
  /** The unsettled Transfers before this one in order: „Wcześniej na liście”. */
  earlier: number;
  /** Up to `QUEUE_PANE_SIDE` unsettled Transfers just before this one, in order. */
  previous: SettleQueueItem[];
  /** Up to `QUEUE_PANE_SIDE` unsettled Transfers after this one, in order. */
  upcoming: SettleQueueItem[];
}

/** The cursor of a stored Transfer, as `then=next`, „Pomiń” and „Przejdź do następnego” send it. */
export function queueCursorOf(key: QueueKey): string {
  return formatQueueCursor({
    transferDate: calendarDateFromDb(key.transferDate),
    createdAtMs: key.createdAt.getTime(),
    id: key.id,
  });
}

export function queueKeyOf(cursor: QueueCursor): QueueKey {
  return {
    id: cursor.id,
    transferDate: new Date(`${cursor.transferDate}T00:00:00Z`),
    createdAt: new Date(cursor.createdAtMs),
  };
}

function unsettledIn(organizationId: string) {
  return { organizationId, allocations: { none: {} } };
}

/** The Transfers after `key` in queue order. */
function after(key: QueueKey) {
  return {
    OR: [
      { transferDate: { gt: key.transferDate } },
      { transferDate: key.transferDate, createdAt: { gt: key.createdAt } },
      { transferDate: key.transferDate, createdAt: key.createdAt, id: { gt: key.id } },
    ],
  };
}

/** The Transfers before `key` in queue order. */
function before(key: QueueKey) {
  return {
    OR: [
      { transferDate: { lt: key.transferDate } },
      { transferDate: key.transferDate, createdAt: { lt: key.createdAt } },
      { transferDate: key.transferDate, createdAt: key.createdAt, id: { lt: key.id } },
    ],
  };
}

const QUEUE_ORDER = [
  { transferDate: "asc" },
  { createdAt: "asc" },
  { id: "asc" },
] as const satisfies object[];

const QUEUE_ORDER_REVERSED = [
  { transferDate: "desc" },
  { createdAt: "desc" },
  { id: "desc" },
] as const satisfies object[];

const QUEUE_ITEM = {
  id: true,
  transferDate: true,
  amountMinor: true,
  currency: true,
  sender: true,
  title: true,
} as const;

/** The id of the first unsettled Transfer after `key`, or of the oldest without one; else null. */
export async function nextUnsettledAfter(
  tx: Tx,
  organizationId: string,
  key: QueueKey | null,
): Promise<string | null> {
  const next = await tx.transfer.findFirst({
    where: key ? { ...unsettledIn(organizationId), ...after(key) } : unsettledIn(organizationId),
    orderBy: [...QUEUE_ORDER],
    select: { id: true },
  });
  return next?.id ?? null;
}

/** The Organization's unsettled Transfers. */
export function countUnsettled(tx: Tx, organizationId: string): Promise<number> {
  return tx.transfer.count({ where: unsettledIn(organizationId) });
}

function money(minorUnits: bigint): Money {
  // The column's CHECK keeps every amount a positive safe integer.
  const amount = moneyFromMinorUnits(Number(minorUnits));
  if (!amount.ok) throw new Error(amount.error);
  return amount.value;
}

function currency(code: string): CurrencyCode {
  const parsed = currencyFromCode(code);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}

/** Where the unsettled Transfer `current` stands in its Organization's queue. */
export async function settleQueueSummary(
  tx: Tx,
  organizationId: string,
  current: QueueKey,
): Promise<SettleQueue> {
  const unsettledTotal = await countUnsettled(tx, organizationId);
  const earlier = await tx.transfer.count({
    where: { ...unsettledIn(organizationId), ...before(current) },
  });
  // The nearest earlier ones, read backwards from this Transfer and then put back in order.
  const previous = await tx.transfer.findMany({
    where: { ...unsettledIn(organizationId), ...before(current) },
    orderBy: [...QUEUE_ORDER_REVERSED],
    take: QUEUE_PANE_SIDE,
    select: QUEUE_ITEM,
  });
  const upcoming = await tx.transfer.findMany({
    where: { ...unsettledIn(organizationId), ...after(current) },
    orderBy: [...QUEUE_ORDER],
    take: QUEUE_PANE_SIDE,
    select: QUEUE_ITEM,
  });
  return {
    unsettledTotal,
    earlier,
    previous: previous.reverse().map(queueItem),
    upcoming: upcoming.map(queueItem),
  };
}

function queueItem(row: {
  id: string;
  transferDate: Date;
  amountMinor: bigint;
  currency: string;
  sender: string;
  title: string;
}): SettleQueueItem {
  return {
    id: row.id,
    transferDate: calendarDateFromDb(row.transferDate),
    amountMinor: money(row.amountMinor),
    currency: currency(row.currency),
    sender: row.sender,
    title: row.title,
  };
}
