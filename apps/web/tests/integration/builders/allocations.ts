// Test-data builder for Allocations (settle-transfer spec, #23). Data is synthetic.
import { db } from "@/server/db";

type AllocationRow = Awaited<ReturnType<typeof db.allocation.create>>;

export interface AllocationInput {
  transferId: string;
  memberId: string;
  /** 2026 by default. */
  duesYear?: number;
  /** 12 000 (120 zł) by default. */
  amountMinor?: bigint | number;
  currency?: string;
  /** The Rate recorded with the Allocation; 12 000 by default. */
  rateMinor?: bigint | number;
}

/**
 * Inserts one Allocation, bypassing the core's Settlement rules: only the database's
 * checks and composite keys apply. Tests use it to set up what earlier Settlements saved.
 */
export async function buildAllocation(
  organizationId: string,
  input: AllocationInput,
): Promise<AllocationRow> {
  return db.allocation.create({
    data: {
      organizationId,
      transferId: input.transferId,
      memberId: input.memberId,
      duesYear: input.duesYear ?? 2026,
      amountMinor: BigInt(input.amountMinor ?? 12_000),
      currency: input.currency ?? "PLN",
      rateMinor: BigInt(input.rateMinor ?? 12_000),
    },
  });
}
