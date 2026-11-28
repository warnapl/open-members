// Member-details spec: AC1, AC3 (address), E3 and E5 at the query boundary. The page's
// composition is covered by `surface.test.ts` and the manual QA script.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getOwnDetails } from "@/features/member-details/queries";
import { db } from "@/server/db";
import { requireMember } from "@/server/guards";
import type { MemberContext } from "@/server/org-context";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOrganization,
} from "./builders/organizations";
import { buildUser, buildUserWithPassword } from "./builders/users";
import { testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

type Member = Awaited<ReturnType<typeof buildMember>>;

let orgA: string;
let orgB: string;
let kuba: Member;
let ewa: Member;
let operator: Member;
let outsider: Member;

beforeAll(async () => {
  orgA = (await buildConfiguredOrganization()).id;
  orgB = (await buildOrganization()).id;
  // Ewa is deliberately not the first profile inserted, so a query that ignored its filters
  // and returned the first row would fail.
  kuba = await buildMember(orgA, { firstName: "Kuba", lastName: "Testowy" });
  ewa = await buildMember(orgA, { firstName: "Ewa", lastName: "Próbna" });
  operator = await buildMember(orgA, {
    role: "operator",
    firstName: "Olga",
    lastName: "Wiśniewska",
  });
  outsider = await buildMember(orgB, { firstName: "Obcy", lastName: "Spoza" });
});

beforeEach(() => {
  testRequest.reset();
});

afterAll(async () => {
  await db.$disconnect();
});

function detailsOf(member: Member) {
  return {
    email: member.user.email,
    firstName: member.profile.firstName,
    lastName: member.profile.lastName,
  };
}

async function signedInContext(member: Member): Promise<MemberContext> {
  await signInAs(member.user.email, member.password);
  return requireMember();
}

describe("getOwnDetails (AC1)", () => {
  it("returns exactly the signed-in Member's email, first name and last name", async () => {
    const details = await getOwnDetails(await signedInContext(ewa));

    expect(details).toEqual(detailsOf(ewa));
    expect(Object.keys(details ?? {}).sort()).toEqual(["email", "firstName", "lastName"]);
  });

  it("returns an Operator's own details on the same query", async () => {
    await expect(getOwnDetails(await signedInContext(operator))).resolves.toEqual(
      detailsOf(operator),
    );
  });
});

describe("getOwnDetails never returns another Member's data (AC3)", () => {
  it.each([
    ["Ewa", () => ewa],
    ["Kuba", () => kuba],
    ["the Operator", () => operator],
  ])("gives %s only their own values", async (_, member) => {
    const ctx = await signedInContext(member());

    await expect(getOwnDetails(ctx)).resolves.toEqual(detailsOf(member()));
  });

  it("returns null for another Organization's profile under this Organization's id", async () => {
    const ctx: MemberContext = {
      organizationId: orgA,
      memberId: outsider.profile.id,
      userId: outsider.user.id,
      roles: ["member"],
    };

    await expect(getOwnDetails(ctx)).resolves.toBeNull();
  });

  it("returns null when the context's account does not own its profile", async () => {
    const ctx: MemberContext = {
      organizationId: orgA,
      memberId: kuba.profile.id,
      userId: ewa.user.id,
      roles: ["member"],
    };

    await expect(getOwnDetails(ctx)).resolves.toBeNull();
  });
});

describe("profile changed between the guard and the query (E3)", () => {
  it("returns null after the profile is unlinked from the account", async () => {
    const member = await buildMember(orgA);
    const ctx = await signedInContext(member);
    await db.memberProfile.update({ where: { id: member.profile.id }, data: { userId: null } });

    await expect(getOwnDetails(ctx)).resolves.toBeNull();
  });

  it("returns null after the profile is deleted", async () => {
    const member = await buildMember(orgA);
    const ctx = await signedInContext(member);
    await db.memberProfile.delete({ where: { id: member.profile.id } });

    await expect(getOwnDetails(ctx)).resolves.toBeNull();
  });

  it("returns null after the profile is relinked to another account", async () => {
    const member = await buildMember(orgA);
    const ctx = await signedInContext(member);
    const other = await buildUser();
    await db.memberProfile.update({ where: { id: member.profile.id }, data: { userId: other.id } });

    await expect(getOwnDetails(ctx)).resolves.toBeNull();
  });
});

describe("one account with profiles in two Organizations (E5)", () => {
  it("shows the configured Organization's names and the single account email", async () => {
    const { user, password } = await buildUserWithPassword();
    await buildMemberProfile(orgB, { userId: user.id, firstName: "Anna", lastName: "Kowalska" });
    await buildMemberProfile(orgA, { userId: user.id, firstName: "Anna", lastName: "Nowak" });
    await signInAs(user.email, password);

    await expect(getOwnDetails(await requireMember())).resolves.toEqual({
      email: user.email,
      firstName: "Anna",
      lastName: "Nowak",
    });
  });
});
