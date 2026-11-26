// Test-data builder for the Rates by year (settle-transfer spec, Q2). Data is synthetic.
import { db } from "@/server/db";

type DuesRateRow = Awaited<ReturnType<typeof db.duesRate.create>>;

export interface DuesRateOverrides {
  /** `YYYY-MM-DD`, a 1 January; 2026-01-01 by default. */
  validFrom?: string;
  /** 12 000 (120 zł) by default. */
  amountMinor?: bigint | number;
  currency?: string;
}

/** Inserts one Rate row of the Organization, bypassing every check but the database's. */
export async function buildDuesRate(
  organizationId: string,
  overrides: DuesRateOverrides = {},
): Promise<DuesRateRow> {
  return db.duesRate.create({
    data: {
      organizationId,
      validFrom: new Date(`${overrides.validFrom ?? "2026-01-01"}T00:00:00Z`),
      amountMinor: BigInt(overrides.amountMinor ?? 12_000),
      currency: overrides.currency ?? "PLN",
    },
  });
}
