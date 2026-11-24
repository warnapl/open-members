// Signs a builder-made account in through Better Auth's server API, and stores the session
// cookie in the fake request (`testRequest`), as a browser would after the sign-in form.
import { expect } from "vitest";
import { auth } from "@/server/auth";
import { testRequest } from "./next-request";

export async function signInAs(email: string, password: string): Promise<void> {
  const response = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  expect(response.status, "sign-in with builder credentials").toBe(200);
  testRequest.reset();
  testRequest.storeSetCookies(response);
}
