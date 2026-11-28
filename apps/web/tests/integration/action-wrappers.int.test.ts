// memberAction and operatorAction (operator-only spec, section 2): the order of checks,
// both call shapes, the validation result, E1, E2, E8 and the Q6 refusal log.
import { redirect } from "next/navigation";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { operatorAction, type ActionResult } from "@/server/action-wrappers";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { fixtureMemberEchoAction, formFields } from "./authorization/fixtures";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOrganization,
} from "./builders/organizations";
import { buildUserWithPassword } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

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
const renameOwnProfileAction = operatorAction("renameOwnProfileAction", renameSchema, handler);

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
  handler.mockClear();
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
    await buildMemberProfile(orgId, { userId: person.user.id, role: "member" });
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
    const failing = operatorAction("failingAction", z.object({}), async () => {
      throw new Error("programming error");
    });
    const redirecting = operatorAction("redirectingAction", z.object({}), async () =>
      redirect("/backoffice"),
    );

    await expect(failing({})).rejects.toThrow("programming error");
    await expect(redirectTarget(redirecting({}))).resolves.toBe("/backoffice");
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

describe("memberAction", () => {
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
