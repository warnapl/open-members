// /no-membership is session-only (sign-in spec, Q4 and the role and ownership matrix).
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { NoMembershipNotice } from "@/features/auth/components/no-membership-notice";
import { db } from "@/server/db";
import {
  buildConfiguredOrganization,
  buildMember,
  buildOrganization,
} from "./builders/organizations";
import { buildUserWithPassword } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

let orgId: string;

beforeAll(async () => {
  orgId = (await buildConfiguredOrganization()).id;
});

beforeEach(() => {
  testRequest.reset();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("/no-membership", () => {
  it("sends a visitor without a session to /sign-in", async () => {
    await expect(redirectTarget(NoMembershipNotice())).resolves.toBe("/sign-in");
  });

  it("sends a Member to /me", async () => {
    const member = await buildMember(orgId);
    await signInAs(member.user.email, member.password);

    await expect(redirectTarget(NoMembershipNotice())).resolves.toBe("/me");
  });

  it("shows an account without a profile the notice and sign-out only", async () => {
    const { user, password } = await buildUserWithPassword({ name: "Bez Profilu" });
    await signInAs(user.email, password);

    const html = renderToStaticMarkup(await NoMembershipNotice());

    expect(html).toContain(
      "Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się z zarządem.",
    );
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Wyloguj<\/button>/);
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).not.toContain("<a ");
    expect(html).not.toContain(user.email);
    expect(html).not.toContain("Bez Profilu");
  });

  it("shows the notice to an account whose only profile is in another Organization", async () => {
    const outsider = await buildMember((await buildOrganization()).id);
    await signInAs(outsider.user.email, outsider.password);

    const html = renderToStaticMarkup(await NoMembershipNotice());

    expect(html).toContain("Brak członkostwa");
  });
});
