// The panel navigation renders by the caller's roles (operator-without-membership spec,
// „Navigation” and step 7). An Operator without a member profile sees only „Zaplecze”, and
// the navigation never redirects them, which on `/backoffice` would be a loop.
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PanelNav } from "@/features/auth/components/panel-shell";
import { db } from "@/server/db";
import { buildConfiguredOrganization, buildMember, buildOperator } from "./builders/organizations";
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

/** The navigation's link labels, in order, and whether it offers sign-out. */
async function renderedNav(): Promise<{ links: string[]; signOut: boolean }> {
  const html = renderToStaticMarkup(await PanelNav());
  const links = [...html.matchAll(/<a [^>]*>([^<]+)<\/a>/g)].map((match) => match[1] ?? "");
  return { links, signOut: html.includes(">Wyloguj</button>") };
}

describe("PanelNav", () => {
  it("sends a signed-out visitor to sign-in before rendering panel links", async () => {
    await expect(redirectTarget(PanelNav())).resolves.toBe("/sign-in");
  });

  it("shows an Operator without a member profile only „Zaplecze” and sign-out, without redirecting", async () => {
    const operator = await buildOperator(orgId);
    await signInAs(operator.user.email, operator.password);

    await expect(renderedNav()).resolves.toEqual({ links: ["Zaplecze"], signOut: true });
  });

  it("shows an Operator who is also a Member all four links", async () => {
    const operator = await buildMember(orgId, { role: "operator" });
    await signInAs(operator.user.email, operator.password);

    await expect(renderedNav()).resolves.toEqual({
      links: ["Mój panel", "Historia wpłat", "Moje dane", "Zaplecze"],
      signOut: true,
    });
  });

  it("shows a Member the three Member links and no „Zaplecze”", async () => {
    const member = await buildMember(orgId);
    await signInAs(member.user.email, member.password);

    await expect(renderedNav()).resolves.toEqual({
      links: ["Mój panel", "Historia wpłat", "Moje dane"],
      signOut: true,
    });
  });

  it("sends an account without a role to /no-membership", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(redirectTarget(PanelNav())).resolves.toBe("/no-membership");
  });
});
