// Variables the global setup passes to the tests. Only the E2E harness reads them; the app
// never does, so they are not in .env.example.
export const E2E_ENV = {
  baseUrl: "OPEN_MEMBERS_E2E_BASE_URL",
  demoPassword: "OPEN_MEMBERS_E2E_DEMO_PASSWORD",
  otherMemberId: "OPEN_MEMBERS_E2E_OTHER_MEMBER_ID",
  /** The throwaway container's database, for journeys that must break it on purpose. */
  databaseUrl: "OPEN_MEMBERS_E2E_DATABASE_URL",
} as const;

export function e2eEnv(key: keyof typeof E2E_ENV): string {
  const value = process.env[E2E_ENV[key]];
  if (!value) {
    throw new Error(`${E2E_ENV[key]} is not set. Run the tests with \`npm run test:e2e\`.`);
  }
  return value;
}
