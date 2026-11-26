-- AlterTable
-- Edited: added nullable, backfilled at the end of this file, then made NOT NULL.
ALTER TABLE "member_profiles" ADD COLUMN     "dues_start_date" DATE;

-- CreateTable
CREATE TABLE "allocations" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "transfer_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "dues_year" INTEGER NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "rate_minor" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dues_rates" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "valid_from" DATE NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dues_rates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "allocations_organization_id_id_key" ON "allocations"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "dues_rates_organization_id_id_key" ON "dues_rates"("organization_id", "id");

-- CreateIndex
CREATE INDEX "allocations_organization_id_member_id_dues_year_idx" ON "allocations"("organization_id", "member_id", "dues_year");

-- CreateIndex
CREATE UNIQUE INDEX "allocations_organization_id_transfer_id_member_id_dues_year_key" ON "allocations"("organization_id", "transfer_id", "member_id", "dues_year");

-- CreateIndex
CREATE UNIQUE INDEX "dues_rates_organization_id_valid_from_key" ON "dues_rates"("organization_id", "valid_from");

-- AddForeignKey
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_organization_id_transfer_id_fkey" FOREIGN KEY ("organization_id", "transfer_id") REFERENCES "transfers"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_organization_id_member_id_fkey" FOREIGN KEY ("organization_id", "member_id") REFERENCES "member_profiles"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dues_rates" ADD CONSTRAINT "dues_rates_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Hand-written: Prisma does not model CHECK constraints (engineering standards).
-- Amounts and Rates are positive minor units within Number.MAX_SAFE_INTEGER, so reading a
-- row as a JavaScript number never loses precision (ADR-0004).
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_amount_minor_range" CHECK ("amount_minor" BETWEEN 1 AND 9007199254740991);
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_rate_minor_range" CHECK ("rate_minor" BETWEEN 1 AND 9007199254740991);
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_currency_format" CHECK ("currency" ~ '^[A-Z]{3}$');
-- The core's DuesYear range, as CalendarDate's.
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_dues_year_range" CHECK ("dues_year" BETWEEN 1900 AND 9999);

ALTER TABLE "dues_rates" ADD CONSTRAINT "dues_rates_amount_minor_range" CHECK ("amount_minor" BETWEEN 1 AND 9007199254740991);
ALTER TABLE "dues_rates" ADD CONSTRAINT "dues_rates_currency_format" CHECK ("currency" ~ '^[A-Z]{3}$');
-- A Rate starts on 1 January (R01). A later dues-period story drops this check.
ALTER TABLE "dues_rates" ADD CONSTRAINT "dues_rates_valid_from_first_of_year" CHECK (EXTRACT(MONTH FROM "valid_from") = 1 AND EXTRACT(DAY FROM "valid_from") = 1 AND "valid_from" BETWEEN '1900-01-01' AND '9999-01-01');

-- Backfill (settle-transfer spec, Data Model). Every existing Organization gets the brief's
-- baseline Rate, 120 zł, in its own currency, from 1 January of the year it was created in
-- Europe/Warsaw. Allocations start empty, so rate_minor needs no backfill.
INSERT INTO "dues_rates" ("id", "organization_id", "valid_from", "amount_minor", "currency")
SELECT uuidv7(), "id", make_date(EXTRACT(YEAR FROM "created_at" AT TIME ZONE 'Europe/Warsaw')::int, 1, 1), 12000, "currency"
FROM "organizations";

-- Every existing profile owes dues from the day it was created, in Europe/Warsaw.
UPDATE "member_profiles" SET "dues_start_date" = ("created_at" AT TIME ZONE 'Europe/Warsaw')::date;
ALTER TABLE "member_profiles" ALTER COLUMN "dues_start_date" SET NOT NULL;
ALTER TABLE "member_profiles" ADD CONSTRAINT "member_profiles_dues_start_date_range" CHECK ("dues_start_date" BETWEEN '1900-01-01' AND '9999-12-31');
