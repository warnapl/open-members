"use server";

import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { operatorAction, type ActionResult } from "@/server/action-wrappers";
import { safeErrorLabel } from "@/server/safe-error";
import { calendarDateToDb, todayInWarsaw } from "../dates";
import { organizationCurrency } from "../queries";
import { transfersImportedHref } from "../routes";
import { checkImportRows } from "./check-import-rows";
import { mapExportRow } from "./map-export-row";
import { importFileMessage } from "./messages";
import { buildImportPreview, offeredDateRange, type ImportPreview } from "./preview";
import { listTransferMatchKeys } from "./queries";
import { readBankExport } from "./read-bank-export";
import { importTransfersInputSchema, previewTransferImportInputSchema } from "./schemas";

/**
 * Reads an uploaded bank CSV export and returns the rows that can become Transfers, with
 * the ones matching a Transfer of the Organization marked (D28) and the rest counted per
 * reason (D30). Saves nothing and logs nothing; the file is dropped when the request ends
 * (import-csv spec, section 4).
 */
export const previewTransferImportAction = operatorAction(
  "previewTransferImportAction",
  ["transfers.import"],
  previewTransferImportInputSchema,
  async (ctx, { file }): Promise<ActionResult<ImportPreview>> => {
    const currency = await organizationCurrency(ctx);
    const today = todayInWarsaw();
    const read = readBankExport(new Uint8Array(await file.arrayBuffer()));
    if (!read.ok) {
      return { ok: false, formErrors: [], fieldErrors: { file: [importFileMessage(read)] } };
    }
    const { columns, records } = read.value;
    const mapped = records.map(({ line, fields }) => ({
      line,
      row: mapExportRow(fields, columns, currency, today),
    }));
    // With no offered row, no query runs.
    const range = offeredDateRange(mapped);
    const existing = new Set(range ? await listTransferMatchKeys(ctx, range) : []);
    return { ok: true, data: buildImportPreview(mapped, records.length, currency, existing) };
  },
);

/**
 * Saves the ticked rows as unsettled Transfers of the caller's Organization, all or none,
 * then opens the register's first page with the number imported (Q5). Every row is checked
 * again like a Transfer typed by hand (Q6). Returns a result only on a refusal, invalid
 * input or a failed save.
 */
export const importTransfersAction = operatorAction(
  "importTransfersAction",
  ["transfers.import"],
  importTransfersInputSchema,
  async (ctx, { rows }): Promise<ActionResult<never>> => {
    // Throws for a currency missing from the core's table (E18): a configuration error.
    const currency = await organizationCurrency(ctx);
    const transfers = checkImportRows(rows, currency, todayInWarsaw());
    if (!transfers) return { ok: false, error: "transfer_import.rows_invalid" };

    try {
      // One transaction, so every row is saved or none, even if Prisma splits the insert.
      await db.$transaction(async (tx) =>
        tx.transfer.createMany({
          data: transfers.map((transfer) => ({
            organizationId: ctx.organizationId,
            transferDate: calendarDateToDb(transfer.transferDate),
            amountMinor: BigInt(transfer.amount),
            currency: transfer.currency,
            sender: transfer.sender,
            title: transfer.title,
          })),
        }),
      );
    } catch (error) {
      // A database message can quote a row, and so a Sender or a title: log only the event,
      // the action, the error's name and code, and the row count (import-csv spec, section 4).
      console.error({
        event: "transfer_import.save_failed",
        action: "importTransfersAction",
        error: safeErrorLabel(error),
        rowCount: transfers.length,
      });
      return { ok: false, error: "transfer_import.save_failed" };
    }
    // Outside the save's failure handling, so the redirect is never caught as a failed save.
    redirect(transfersImportedHref(transfers.length));
  },
);
