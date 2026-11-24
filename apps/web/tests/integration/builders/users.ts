// Test-data builders for Better Auth accounts. Data is synthetic (engineering standards:
// personal data stays out of fixtures). Each call creates unique rows, so tests in one
// file do not collide.
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/server/db";

/** Password given to builder-made credential accounts unless a test sets its own. */
export const TEST_PASSWORD = "integration-test-password";

type UserRow = Awaited<ReturnType<typeof db.user.create>>;
type AccountRow = Awaited<ReturnType<typeof db.account.create>>;

export interface UserOverrides {
  id?: string;
  name?: string;
  email?: string;
  emailVerified?: boolean;
}

/** Inserts a `User` row with a unique id and `@example.test` email. */
export async function buildUser(overrides: UserOverrides = {}): Promise<UserRow> {
  const id = overrides.id ?? randomUUID();
  return db.user.create({
    data: {
      id,
      name: overrides.name ?? "Test User",
      email: overrides.email ?? `user-${id}@example.test`,
      emailVerified: overrides.emailVerified ?? false,
    },
  });
}

// Hashing is deliberately slow; the default password is hashed once per test file.
let defaultPasswordHash: Promise<string> | undefined;

function passwordHash(password: string): Promise<string> {
  if (password !== TEST_PASSWORD) return hashPassword(password);
  defaultPasswordHash ??= hashPassword(TEST_PASSWORD);
  return defaultPasswordHash;
}

/**
 * Inserts the credential `Account` Better Auth uses for email and password sign-in:
 * provider `credential`, account id equal to the user id, and the password hashed with
 * Better Auth's own hasher.
 */
export async function buildCredentialAccount(
  userId: string,
  password: string = TEST_PASSWORD,
): Promise<AccountRow> {
  return db.account.create({
    data: {
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: await passwordHash(password),
    },
  });
}

/** A user who can sign in with email and password. */
export async function buildUserWithPassword(
  overrides: UserOverrides & { password?: string } = {},
): Promise<{ user: UserRow; account: AccountRow; password: string }> {
  const { password = TEST_PASSWORD, ...userOverrides } = overrides;
  const user = await buildUser(userOverrides);
  const account = await buildCredentialAccount(user.id, password);
  return { user, account, password };
}
