import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PanelNav } from "@/features/auth/components/panel-shell";
import type { Workspace } from "@/features/auth/panel-nav";
import { db } from "@/server/db";
import { buildConfiguredOrganization, buildMember, buildOperator } from "./builders/organizations";
import { buildUserWithPassword } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

let orgId: string;

beforeAll(async () => {
  orgId = (await buildConfiguredOrganization()).id;
});
beforeEach(() => testRequest.reset());
afterAll(async () => {
  await db.$disconnect();
});

/** Include both responsive variants. Browser tests cover which controls are visible. */
async function destinations(workspace: Workspace) {
  const html = renderToStaticMarkup(await PanelNav({ workspace }));
  expect(html).toContain("Wyloguj");
  return new Set([...html.matchAll(/<a\b[^>]* href="([^"]+)"/g)].map((match) => match[1]));
}

const member = ["/me", "/me/payments", "/me/details"];
const operator = ["/backoffice", "/backoffice/members", "/backoffice/transfers"];

describe("PanelNav", () => {
  it("sends a signed-out visitor to sign-in before rendering panel links", async () => {
    await expect(redirectTarget(PanelNav({ workspace: "operator" }))).resolves.toBe("/sign-in");
  });

  it("offers the Operator workspace to an Operator without a Member profile", async () => {
    const account = await buildOperator(orgId);
    await signInAs(account.user.email, account.password);
    expect(await destinations("operator")).toEqual(new Set(operator));
  });

  it("server-renders the narrow menu as a disclosure with every destination and sign-out", async () => {
    // Server rendering is what the browser shows before the drawer hydrates.
    const account = await buildOperator(orgId);
    await signInAs(account.user.email, account.password);
    const html = renderToStaticMarkup(await PanelNav({ workspace: "operator" }));
    const disclosure = /<details\b[^>]*>(.*?)<\/details>/.exec(html)?.[1] ?? "";

    expect(disclosure).toMatch(/^<summary\b[^>]*>Otwórz menu<\/summary>/);
    expect([...disclosure.matchAll(/<a\b[^>]* href="([^"]+)"/g)].map((match) => match[1])).toEqual(
      operator,
    );
    expect(disclosure).toMatch(/<form\b.*<button[^>]*type="submit".*<span>Wyloguj<\/span>/);
  });

  it("offers a switch to the other home only for a dual-role caller", async () => {
    const account = await buildMember(orgId, { role: "operator" });
    await signInAs(account.user.email, account.password);
    expect(await destinations("operator")).toEqual(new Set([...operator, "/me"]));
    expect(await destinations("member")).toEqual(new Set([...member, "/backoffice"]));
  });

  it("offers a Member only the three Member links", async () => {
    const account = await buildMember(orgId);
    await signInAs(account.user.email, account.password);
    expect(await destinations("member")).toEqual(new Set(member));
  });

  it("sends an account without a role to /no-membership", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);
    await expect(redirectTarget(PanelNav({ workspace: "member" }))).resolves.toBe("/no-membership");
  });
});
