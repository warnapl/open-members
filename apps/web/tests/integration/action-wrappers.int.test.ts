// memberAction and operatorAction (operator-only spec, section 2): the order of checks,
// both call shapes, the validation result, E1, E2, E8 and the Q6 refusal log; the
// Operator without a member profile (operator-without-membership spec, Q5, D37); and a
// caller who lacks one of an action's named actions (named-actions spec, section 3, E3).
import { redirect } from "next/navigation";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { memberAction, operatorAction, type ActionResult } from "@/server/action-wrappers";
import { db } from "@/server/db";
import type { MemberContext, OrgContext } from "@/server/org-context";
import type * as RolePermissionsModule from "@/server/role-permissions";
import { fixtureMemberEchoAction, formFields } from "./authorization/fixtures";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOperator,
  buildOrganization,
} from "./builders/organizations";
import { buildUserWithPassword } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";
import { operatorHoldsAllExcept, restoreRoleMap } from "./support/role-map";
import { signInAs } from "./support/sessions";

vi.mock("@/server/role-permissions", async (importOriginal) => ({
  rolePermissions: {
    ...(await importOriginal<typeof RolePermissionsModule>()).rolePermissions,
  },
}));

let orgId: string;

beforeAll(async () => {
  orgId = (await buildConfiguredOrganization()).id;
});

afterAll(async () => {
  await db.$disconnect();
});

// A rename with a cross-field rule, so both `fieldErrors` and `formErrors` can occur.
const renameSchema = z.preprocess(
  formFields,
  z
    .object({ firstName: z.string().min(1), confirmFirstName: z.string() })
    .refine((input) => input.firstName === input.confirmFirstName, "Imiona się różnią."),
);
type RenameInput = z.output<typeof renameSchema>;

const handler = vi.fn(
  async (ctx: OrgContext, input: RenameInput): Promise<ActionResult<{ memberId: string }>> => {
    if (ctx.memberId === null) throw new Error("This handler needs a member profile.");
    await db.memberProfile.update({
      where: { organizationId_id: { organizationId: ctx.organizationId, id: ctx.memberId } },
      data: { firstName: input.firstName },
    });
    return { ok: true, data: { memberId: ctx.memberId } };
  },
);
const renameOwnProfileAction = operatorAction(
  "renameOwnProfileAction",
  ["members.view"],
  renameSchema,
  handler,
);

// Test-only: no production memberAction exists yet (memberActionAllowList is empty).
const memberHandler = vi.fn(
  async (ctx: MemberContext, input: RenameInput): Promise<ActionResult<{ memberId: string }>> => {
    await db.memberProfile.update({
      where: { organizationId_id: { organizationId: ctx.organizationId, id: ctx.memberId } },
      data: { firstName: input.firstName },
    });
    return { ok: true, data: { memberId: ctx.memberId } };
  },
);
const renameMyProfileAction = memberAction("renameMyProfileAction", renameSchema, memberHandler);

const validInput = { firstName: "Nowe", confirmFirstName: "Nowe" };
const SECRET_INPUT = "Tajne-Imie-123";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

let parse: ReturnType<typeof vi.spyOn>;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  testRequest.reset();
  vi.restoreAllMocks();
  restoreRoleMap();
  handler.mockClear();
  memberHandler.mockClear();
  parse = vi.spyOn(renameSchema, "safeParse");
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

async function profileNames(): Promise<string[]> {
  const rows = await db.memberProfile.findMany({ select: { id: true, firstName: true } });
  return rows.map((row) => `${row.id}:${row.firstName}`).sort();
}

async function signedIn(role: "member" | "operator") {
  const person = await buildMember(orgId, { role });
  await signInAs(person.user.email, person.password);
  return person;
}

function expectNothingRan(): void {
  expect(parse).not.toHaveBeenCalled();
  expect(handler).not.toHaveBeenCalled();
}

describe("refused callers (Q3, AC2)", () => {
  it("answers an anonymous caller auth.unauthenticated and logs no userId", async () => {
    const before = await profileNames();

    await expect(renameOwnProfileAction(validInput)).resolves.toEqual({
      ok: false,
      error: "auth.unauthenticated",
    });

    expectNothingRan();
    expect(warn).toHaveBeenCalledExactlyOnceWith({
      event: "auth.unauthenticated",
      action: "renameOwnProfileAction",
    });
    expect(await profileNames()).toEqual(before);
  });

  it("answers an account without a profile here auth.unauthenticated and logs its userId", async () => {
    const outsider = await buildMember((await buildOrganization()).id, { role: "operator" });
    await signInAs(outsider.user.email, outsider.password);

    await expect(renameOwnProfileAction(validInput)).resolves.toEqual({
      ok: false,
      error: "auth.unauthenticated",
    });

    expectNothingRan();
    expect(warn).toHaveBeenCalledExactlyOnceWith({
      event: "auth.unauthenticated",
      action: "renameOwnProfileAction",
      userId: outsider.user.id,
    });
  });

  it("answers a Member auth.forbidden, logs the userId and changes nothing", async () => {
    const member = await signedIn("member");
    const before = await profileNames();

    await expect(renameOwnProfileAction(validInput)).resolves.toEqual({
      ok: false,
      error: "auth.forbidden",
    });

    expectNothingRan();
    expect(warn).toHaveBeenCalledExactlyOnceWith({
      event: "auth.forbidden",
      action: "renameOwnProfileAction",
      userId: member.user.id,
    });
    expect(await profileNames()).toEqual(before);
  });

  it("answers an Operator elsewhere who is a Member here auth.forbidden", async () => {
    const person = await buildMember((await buildOrganization()).id, { role: "operator" });
    await buildMemberProfile(orgId, { userId: person.user.id });
    await signInAs(person.user.email, person.password);

    await expect(renameOwnProfileAction(validInput)).resolves.toEqual({
      ok: false,
      error: "auth.forbidden",
    });
    expectNothingRan();
  });

  it.each([
    ["malformed input", [{ firstName: 42 }]],
    ["no arguments", []],
    ["three arguments", [null, validInput, "extra"]],
  ])("refuses a Member before looking at %s (E3)", async (_, args) => {
    await signedIn("member");

    await expect(renameOwnProfileAction(...args)).resolves.toEqual({
      ok: false,
      error: "auth.forbidden",
    });
    expectNothingRan();
  });

  it("refuses an anonymous caller before checking the number of arguments", async () => {
    await expect(renameOwnProfileAction()).resolves.toEqual({
      ok: false,
      error: "auth.unauthenticated",
    });
    expectNothingRan();
  });

  it("never puts an email or an input value in the log line (Q6)", async () => {
    const member = await signedIn("member");

    await renameOwnProfileAction({ firstName: SECRET_INPUT, confirmFirstName: SECRET_INPUT });

    const line = JSON.stringify(warn.mock.calls);
    expect(line).not.toContain(member.user.email);
    expect(line).not.toContain(SECRET_INPUT);
  });
});

describe("an Operator's call", () => {
  it("runs the handler with the caller's context and the parsed input", async () => {
    const operator = await signedIn("operator");

    await expect(renameOwnProfileAction(validInput)).resolves.toEqual({
      ok: true,
      data: { memberId: operator.profile.id },
    });

    expect(handler).toHaveBeenCalledExactlyOnceWith(
      {
        organizationId: orgId,
        userId: operator.user.id,
        roles: ["member", "operator"],
        memberId: operator.profile.id,
      },
      validInput,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it("strips an Organization selector from the input (E4)", async () => {
    await signedIn("operator");

    await renameOwnProfileAction({ ...validInput, organizationId: "another-organization" });

    expect(handler.mock.calls[0]?.[1]).toEqual(validInput);
  });

  it("gives the same result for (formData) and (prevState, formData) (Q7, E14)", async () => {
    const operator = await signedIn("operator");
    const expected = { ok: true, data: { memberId: operator.profile.id } };

    await expect(renameOwnProfileAction(form(validInput))).resolves.toEqual(expected);
    await expect(renameOwnProfileAction({ ok: true }, form(validInput))).resolves.toEqual(expected);
    expect(handler.mock.calls.map((call) => call[1])).toEqual([validInput, validInput]);
  });

  it.each([
    ["no arguments", []],
    ["three arguments", [null, validInput, "extra"]],
  ])("answers %s with action.invalid_call without parsing", async (_, args) => {
    await signedIn("operator");

    await expect(renameOwnProfileAction(...args)).resolves.toEqual({
      ok: false,
      error: "action.invalid_call",
    });
    expectNothingRan();
  });

  it("returns field errors for malformed input without running the handler", async () => {
    await signedIn("operator");

    const result = await renameOwnProfileAction({ firstName: "", confirmFirstName: "" });

    expect(result).toMatchObject({ ok: false, formErrors: [] });
    expect(result).toHaveProperty("fieldErrors.firstName");
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns a failed cross-field rule as a form error", async () => {
    await signedIn("operator");

    await expect(
      renameOwnProfileAction({ firstName: "Anna", confirmFirstName: "Ania" }),
    ).resolves.toEqual({ ok: false, formErrors: ["Imiona się różnią."], fieldErrors: {} });
    expect(handler).not.toHaveBeenCalled();
  });

  it("lets a handler's exception and redirect() propagate (E8)", async () => {
    await signedIn("operator");
    const failing = operatorAction("failingAction", ["members.view"], z.object({}), async () => {
      throw new Error("programming error");
    });
    const redirecting = operatorAction(
      "redirectingAction",
      ["members.view"],
      z.object({}),
      async () => redirect("/backoffice"),
    );

    await expect(failing({})).rejects.toThrow("programming error");
    await expect(redirectTarget(redirecting({}))).resolves.toBe("/backoffice");
  });
});

describe("named actions (named-actions spec, section 3)", () => {
  // Like createTransferAndSettleAction: two named actions.
  const twoPermissionAction = operatorAction(
    "renameWithTwoPermissionsAction",
    ["transfers.create", "transfers.settle"],
    renameSchema,
    handler,
  );

  it.each(["transfers.create", "transfers.settle"] as const)(
    "refuses an Operator whose role lacks %s with auth.forbidden before parsing, and changes nothing (E3)",
    async (missing) => {
      const operator = await signedIn("operator");
      operatorHoldsAllExcept(missing);
      const before = await profileNames();

      await expect(twoPermissionAction(validInput)).resolves.toEqual({
        ok: false,
        error: "auth.forbidden",
      });

      expectNothingRan();
      expect(warn).toHaveBeenCalledExactlyOnceWith({
        event: "auth.forbidden",
        action: "renameWithTwoPermissionsAction",
        userId: operator.user.id,
      });
      expect(await profileNames()).toEqual(before);
    },
  );

  it("runs when the role lacks only a named action the action does not list", async () => {
    await signedIn("operator");
    operatorHoldsAllExcept("members.view", "rates.edit");

    await expect(twoPermissionAction(validInput)).resolves.toMatchObject({ ok: true });
    expect(handler).toHaveBeenCalledOnce();
  });
});

describe("changes between two calls (E1, E2)", () => {
  it("refuses an Operator demoted after the first call", async () => {
    const operator = await signedIn("operator");
    await expect(renameOwnProfileAction(validInput)).resolves.toMatchObject({ ok: true });
    await db.organizationRole.deleteMany({ where: { userId: operator.user.id } });
    handler.mockClear();
    parse.mockClear();
    const before = await profileNames();

    await expect(renameOwnProfileAction(validInput)).resolves.toEqual({
      ok: false,
      error: "auth.forbidden",
    });

    expectNothingRan();
    expect(await profileNames()).toEqual(before);
  });

  it("refuses a caller whose session ended after the first call", async () => {
    const operator = await signedIn("operator");
    await expect(renameOwnProfileAction(validInput)).resolves.toMatchObject({ ok: true });
    await db.session.deleteMany({ where: { userId: operator.user.id } });
    handler.mockClear();
    parse.mockClear();
    const before = await profileNames();

    await expect(renameOwnProfileAction(validInput)).resolves.toEqual({
      ok: false,
      error: "auth.unauthenticated",
    });

    expectNothingRan();
    expect(await profileNames()).toEqual(before);
  });

  it("refuses a caller whose profile was unlinked and role removed after the first call", async () => {
    const operator = await signedIn("operator");
    await expect(renameOwnProfileAction(validInput)).resolves.toMatchObject({ ok: true });
    await db.memberProfile.update({ where: { id: operator.profile.id }, data: { userId: null } });
    await db.organizationRole.deleteMany({ where: { userId: operator.user.id } });
    handler.mockClear();
    parse.mockClear();
    const before = await profileNames();

    await expect(renameOwnProfileAction(validInput)).resolves.toEqual({
      ok: false,
      error: "auth.unauthenticated",
    });

    expectNothingRan();
    expect(await profileNames()).toEqual(before);
    expect(warn).toHaveBeenLastCalledWith({
      event: "auth.unauthenticated",
      action: "renameOwnProfileAction",
      userId: operator.user.id,
    });
  });
});

describe("an Operator without a member profile (operator-without-membership spec)", () => {
  async function signedInOperatorWithoutProfile() {
    const operator = await buildOperator(orgId);
    await signInAs(operator.user.email, operator.password);
    return operator;
  }

  it("is refused by a Member action with auth.forbidden before parsing, and nothing changes (Q5)", async () => {
    const operator = await signedInOperatorWithoutProfile();
    const before = await profileNames();

    await expect(renameMyProfileAction(validInput)).resolves.toEqual({
      ok: false,
      error: "auth.forbidden",
    });

    expect(parse).not.toHaveBeenCalled();
    expect(memberHandler).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledExactlyOnceWith({
      event: "auth.forbidden",
      action: "renameMyProfileAction",
      userId: operator.user.id,
    });
    expect(await profileNames()).toEqual(before);
  });

  it("runs an Operator action with a context that has no member profile (D37)", async () => {
    const operator = await signedInOperatorWithoutProfile();
    const echo = operatorAction(
      "echoContextAction",
      ["members.view"],
      z.object({}),
      async (ctx) => ({ ok: true, data: ctx }),
    );

    await expect(echo({})).resolves.toEqual({
      ok: true,
      data: {
        organizationId: orgId,
        userId: operator.user.id,
        roles: ["operator"],
        memberId: null,
      },
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it("is answered auth.unauthenticated by both wrappers once the role row is deleted (E3)", async () => {
    const operator = await signedInOperatorWithoutProfile();
    await db.organizationRole.delete({ where: { id: operator.role.id } });

    for (const action of [renameMyProfileAction, renameOwnProfileAction]) {
      await expect(action(validInput)).resolves.toEqual({
        ok: false,
        error: "auth.unauthenticated",
      });
    }
    expect(handler).not.toHaveBeenCalled();
    expect(memberHandler).not.toHaveBeenCalled();
  });
});

describe("memberAction", () => {
  it("runs for an Operator who is also a Member with their own MemberContext", async () => {
    const operator = await signedIn("operator");

    await expect(renameMyProfileAction(validInput)).resolves.toEqual({
      ok: true,
      data: { memberId: operator.profile.id },
    });
    expect(memberHandler).toHaveBeenCalledExactlyOnceWith(
      {
        organizationId: orgId,
        userId: operator.user.id,
        roles: ["member", "operator"],
        memberId: operator.profile.id,
      },
      validInput,
    );
  });

  it.each(["member", "operator"] as const)("runs for a %s with their own context", async (role) => {
    const person = await signedIn(role);

    await expect(fixtureMemberEchoAction({})).resolves.toEqual({
      ok: true,
      data: { memberId: person.profile.id },
    });
  });

  it("answers an anonymous caller auth.unauthenticated", async () => {
    await expect(fixtureMemberEchoAction({})).resolves.toEqual({
      ok: false,
      error: "auth.unauthenticated",
    });
    expect(warn).toHaveBeenCalledExactlyOnceWith({
      event: "auth.unauthenticated",
      action: "fixtureMemberEchoAction",
    });
  });

  it("answers an account without a profile auth.unauthenticated", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(fixtureMemberEchoAction(form({}))).resolves.toEqual({
      ok: false,
      error: "auth.unauthenticated",
    });
  });
});
