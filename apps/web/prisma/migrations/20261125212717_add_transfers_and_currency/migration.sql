-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "currency" CHAR(3) NOT NULL DEFAULT 'PLN';

-- CreateTable
CREATE TABLE "transfers" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "transfer_date" DATE NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "sender" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "transfers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "transfers_organization_id_transfer_date_created_at_idx" ON "transfers"("organization_id", "transfer_date" DESC, "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "transfers_organization_id_id_key" ON "transfers"("organization_id", "id");

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Hand-written: Prisma does not model CHECK constraints (engineering standards).
-- Amounts are positive minor units within Number.MAX_SAFE_INTEGER, so reading a row as a
-- JavaScript number never loses precision (ADR-0004; add-transfer spec, Q4 and Q11).
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_amount_minor_range" CHECK ("amount_minor" BETWEEN 1 AND 9007199254740991);

-- ISO 4217 codes (ADR-0004).
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_currency_format" CHECK ("currency" ~ '^[A-Z]{3}$');
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_currency_format" CHECK ("currency" ~ '^[A-Z]{3}$');

-- A Sender and a title of 1-140 characters (code points), as the core's newTransfer() checks.
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_sender_length" CHECK (char_length("sender") BETWEEN 1 AND 140);
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_title_length" CHECK (char_length("title") BETWEEN 1 AND 140);

ALTER TABLE "transfers" ADD CONSTRAINT "transfers_version_positive" CHECK ("version" >= 1);
