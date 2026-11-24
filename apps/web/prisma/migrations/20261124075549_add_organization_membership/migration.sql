-- CreateEnum
CREATE TYPE "org_role" AS ENUM ('member', 'operator');

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member_profiles" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "user_id" TEXT,
    "role" "org_role" NOT NULL DEFAULT 'member',
    "membership_number" INTEGER NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "member_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "member_profiles_organization_id_id_key" ON "member_profiles"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "member_profiles_organization_id_membership_number_key" ON "member_profiles"("organization_id", "membership_number");

-- CreateIndex
CREATE UNIQUE INDEX "member_profiles_organization_id_user_id_key" ON "member_profiles"("organization_id", "user_id");

-- AddForeignKey
ALTER TABLE "member_profiles" ADD CONSTRAINT "member_profiles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_profiles" ADD CONSTRAINT "member_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written: Prisma does not model CHECK constraints (engineering standards).
-- Membership numbers are positive with no upper bound (sign-in spec, Q12).
ALTER TABLE "member_profiles" ADD CONSTRAINT "member_profiles_membership_number_check" CHECK ("membership_number" > 0);

-- A name is never blank or whitespace only. trim() strips spaces only, so match any
-- non-whitespace character instead (tabs and newlines count as whitespace).
ALTER TABLE "member_profiles" ADD CONSTRAINT "member_profiles_names_check" CHECK ("first_name" ~ '\S' AND "last_name" ~ '\S');
