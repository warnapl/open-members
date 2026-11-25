// Test-data builder for Transfers. Data is synthetic.
import { db } from "@/server/db";

type TransferRow = Awaited<ReturnType<typeof db.transfer.create>>;

export interface TransferOverrides {
  /** `YYYY-MM-DD`, stored at UTC midnight as `@db.Date` expects. */
  transferDate?: string;
  amountMinor?: bigint | number;
  currency?: string;
  sender?: string;
  title?: string;
  version?: number;
  /** Settable so tests can pin the register's tie-break order. */
  createdAt?: Date;
}

let nextTitle = 1;

/** Inserts a Transfer in the Organization, bypassing the action's checks. */
export async function buildTransfer(
  organizationId: string,
  overrides: TransferOverrides = {},
): Promise<TransferRow> {
  return db.transfer.create({
    data: {
      organizationId,
      transferDate: new Date(`${overrides.transferDate ?? "2026-11-20"}T00:00:00Z`),
      amountMinor: BigInt(overrides.amountMinor ?? 12_000),
      currency: overrides.currency ?? "PLN",
      sender: overrides.sender ?? "Ewa Testowa",
      title: overrides.title ?? `Składka ${nextTitle++}`,
      version: overrides.version,
      createdAt: overrides.createdAt,
    },
  });
}
