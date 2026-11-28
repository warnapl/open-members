-- Destructive, so in its own migration (operator-without-membership spec, Q3 and D46). The
-- add_organization_roles migration has copied every Operator with an account into
-- organization_roles. The rollback SQL is in the PR that adds this migration and in
-- tests/integration/migrations.int.test.ts.

-- AlterTable
ALTER TABLE "member_profiles" DROP COLUMN "role";

-- DropEnum
DROP TYPE "org_role";
