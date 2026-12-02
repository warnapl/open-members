import { calendarDateFromIso, type CalendarDate } from "@open-members/core";
import { z } from "zod";

// The settle queue's cursor (#87 spec, Architecture › Web): the order tuple of the Transfer
// the Operator leaves, `<YYYY-MM-DD>~<createdAt in epoch ms>~<uuid>`. "Next" is the first
// unsettled Transfer whose tuple is greater. The cursor is never looked up, so a Transfer
// deleted meanwhile still moves the run forward, and a forged one only changes where the
// Operator starts in their own Organization's queue. No server-only imports.

/** The queue order of one Transfer: date, then entry time, then id, all ascending (Q4). */
export interface QueueCursor {
  transferDate: CalendarDate;
  /** `created_at` in epoch milliseconds; the column keeps milliseconds (`Timestamptz(3)`). */
  createdAtMs: number;
  /** Lower case. */
  id: string;
}

/** The latest instant a JavaScript `Date` holds. */
const MAX_EPOCH_MS = 8_640_000_000_000_000;

const CURSOR_TEXT = /^(\d{4}-\d{2}-\d{2})~(\d{1,16})~([^~]+)$/;
const uuid = z.uuid();

export function formatQueueCursor(cursor: QueueCursor): string {
  return `${cursor.transferDate}~${cursor.createdAtMs}~${cursor.id}`;
}

/** The cursor in `?after=`, or null for anything malformed: the run then starts from the oldest. */
export function parseQueueCursor(value: unknown): QueueCursor | null {
  if (typeof value !== "string") return null;
  const match = CURSOR_TEXT.exec(value);
  if (!match) return null;
  const [, dateText = "", msText = "", idText = ""] = match;
  const transferDate = calendarDateFromIso(dateText);
  const createdAtMs = Number(msText);
  const id = uuid.safeParse(idText);
  if (!transferDate.ok || !id.success || createdAtMs > MAX_EPOCH_MS) return null;
  return { transferDate: transferDate.value, createdAtMs, id: id.data.toLowerCase() };
}
