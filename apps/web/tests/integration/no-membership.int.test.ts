// /no-membership is session-only (sign-in spec, Q4 and the role and ownership matrix). The
// page calls requireNoMembership() before it renders the notice; enforcement.test.ts checks
// that the page file calls it.
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { NoMembershipNotice } from "@/features/auth/components/no-membership-notice";
import { db } from "@/server/db";
import { requireNoMembership } from "@/server/guards";
import {
  buildConfiguredOrganization,
  buildMember,
  buildOperator,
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
    await expect(redirectTarget(requireNoMembership())).resolves.toBe("/sign-in");
  });

  it("sends a Member to /me", async () => {
    const member = await buildMember(orgId);
    await signInAs(member.user.email, member.password);

    await expect(redirectTarget(requireNoMembership())).resolves.toBe("/me");
  });

  it("sends an Operator without a profile to /me, which sends them on to /backoffice (Q6, E2)", async () => {
    const operator = await buildOperator(orgId);
    await signInAs(operator.user.email, operator.password);

    await expect(redirectTarget(requireNoMembership())).resolves.toBe("/me");
  });

  it("shows an account without a profile the notice and sign-out only", async () => {
    const { user, password } = await buildUserWithPassword({ name: "Bez Profilu" });
    await signInAs(user.email, password);

    await requireNoMembership();
    const html = renderToStaticMarkup(NoMembershipNotice());

    expect(html).toContain(
      "Twoje konto nie jest przypisane do tej organizacji. Skontaktuj się ze swoją organizacją.",
    );
    // The button holds a decorative icon and the visible label.
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>.*<span>Wyloguj<\/span><\/button>/);
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).not.toContain("<a ");
    expect(html).not.toContain(user.email);
    expect(html).not.toContain("Bez Profilu");
  });

  it("shows the notice to an account whose only profile is in another Organization", async () => {
    const outsider = await buildMember((await buildOrganization()).id);
    await signInAs(outsider.user.email, outsider.password);

    await requireNoMembership();
    const html = renderToStaticMarkup(NoMembershipNotice());

    expect(html).toContain("Brak członkostwa");
  });

  it("shows the notice to an account whose only role is in another Organization (E7)", async () => {
    const outsider = await buildOperator((await buildOrganization()).id);
    await signInAs(outsider.user.email, outsider.password);

    await expect(requireNoMembership()).resolves.toEqual({ userId: outsider.user.id });
  });
});
