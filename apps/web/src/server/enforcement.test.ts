// Static enforcement (operator-only spec, section 3). The fixture cases prove that each
// check bites while the real tree is clean; the last block runs the checks on `src/`.
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  classifyRouteFile,
  findUnguardedExports,
  findUnguardedRouteFiles,
  findUnregisteredOperatorActions,
  findUseServerProblems,
  handWrittenActions,
  memberActionAllowList,
  readSourceTree,
  type ActionAllowLists,
  type SourceText,
} from "./enforcement";

const NO_EXEMPTIONS: ActionAllowLists = { handWritten: [], memberActions: {} };

function actions(feature: string, body: string): SourceText {
  return {
    path: `src/features/${feature}/actions.ts`,
    text: `"use server";\nimport { z } from "zod";\n${body}\n`,
  };
}

const WRAPPER_IMPORTS = `import { memberAction, operatorAction } from "@/server/action-wrappers";`;

function scan(files: SourceText[], allow: ActionAllowLists = NO_EXEMPTIONS) {
  return findUnguardedExports(files, allow);
}

describe("findUnguardedExports", () => {
  it("accepts an operatorAction named by its export and reports its key", () => {
    const file = actions(
      "things",
      `${WRAPPER_IMPORTS}
export const renameThingAction = operatorAction("renameThingAction", z.object({}), async () => ({ ok: true, data: null }));
export type RenameThingState = { ok: boolean };`,
    );

    expect(scan([file])).toEqual({
      problems: [],
      operatorActionKeys: ["src/features/things/actions.ts#renameThingAction"],
    });
  });

  it("accepts an aliased wrapper import", () => {
    const file = actions(
      "things",
      `import { operatorAction as guarded } from "@/server/action-wrappers";
export const renameThingAction = guarded("renameThingAction", z.object({}), async () => ({ ok: true, data: null }));`,
    );

    expect(scan([file]).problems).toEqual([]);
  });

  it("fails a memberAction that is not on the allow-list", () => {
    const file = actions(
      "things",
      `${WRAPPER_IMPORTS}
export const deleteThingAction = memberAction("deleteThingAction", z.object({}), async () => ({ ok: true, data: null }));`,
    );

    expect(scan([file]).problems).toEqual([
      "src/features/things/actions.ts#deleteThingAction: memberAction is not on memberActionAllowList; use operatorAction",
    ]);
  });

  it("accepts an allow-listed memberAction", () => {
    const file = actions(
      "profile",
      `${WRAPPER_IMPORTS}
export const updatePhoneAction = memberAction("updatePhoneAction", z.object({}), async () => ({ ok: true, data: null }));`,
    );

    expect(
      scan([file], {
        handWritten: [],
        memberActions: { "src/features/profile/actions.ts#updatePhoneAction": "#99" },
      }),
    ).toEqual({ problems: [], operatorActionKeys: [] });
  });

  it("fails a locally defined function named operatorAction", () => {
    const file = actions(
      "things",
      `function operatorAction(_name: string, _schema: unknown, handler: () => Promise<unknown>) { return handler; }
export const renameThingAction = operatorAction("renameThingAction", z.object({}), async () => null);`,
    );

    expect(scan([file]).problems).toEqual([
      "src/features/things/actions.ts#renameThingAction: is not built by memberAction or operatorAction from @/server/action-wrappers",
    ]);
  });

  it("fails a wrapper imported from another module or as a type", () => {
    const file = actions(
      "things",
      `import { operatorAction } from "@/server/elsewhere";
import type { memberAction } from "@/server/action-wrappers";
export const aAction = operatorAction("aAction", z.object({}), async () => null);
export const bAction = memberAction("bAction", z.object({}), async () => null);`,
    );

    expect(scan([file]).problems).toEqual([
      "src/features/things/actions.ts#aAction: is not built by memberAction or operatorAction from @/server/action-wrappers",
      "src/features/things/actions.ts#bAction: is not built by memberAction or operatorAction from @/server/action-wrappers",
    ]);
  });

  it("fails a plain async function, a let, a re-export and a default export", () => {
    const file = actions(
      "things",
      `${WRAPPER_IMPORTS}
export async function deleteThingAction() { return null; }
export let renameThingAction = operatorAction("renameThingAction", z.object({}), async () => null);
export { helper } from "./helper";
export * from "./more";
export default async function () { return null; }`,
    );

    expect(scan([file]).problems).toEqual([
      "src/features/things/actions.ts#deleteThingAction: is not built by memberAction or operatorAction",
      "src/features/things/actions.ts#renameThingAction: must be declared with const",
      "src/features/things/actions.ts#helper: a re-export is not allowed",
      "src/features/things/actions.ts: a wildcard re-export is not allowed in an actions module",
      "src/features/things/actions.ts: a default export is not allowed in an actions module",
    ]);
  });

  it("fails a non-literal or mismatched action name", () => {
    const file = actions(
      "things",
      `${WRAPPER_IMPORTS}
const NAME = "aAction";
export const aAction = operatorAction(NAME, z.object({}), async () => null);
export const bAction = operatorAction("otherAction", z.object({}), async () => null);`,
    );

    expect(scan([file]).problems).toEqual([
      "src/features/things/actions.ts#aAction: operatorAction needs the export name as a string literal",
      'src/features/things/actions.ts#bAction: operatorAction is named "otherAction" instead of "bAction"',
    ]);
  });

  it("exempts only the hand-written functions that are listed", () => {
    const file = actions(
      "auth",
      `export async function signInAction() { return null; }
export async function resetPasswordAction() { return null; }`,
    );

    expect(
      scan([file], {
        handWritten: ["src/features/auth/actions.ts#signInAction"],
        memberActions: {},
      }).problems,
    ).toEqual([
      "src/features/auth/actions.ts#resetPasswordAction: is not built by memberAction or operatorAction",
    ]);
  });

  it("fails list entries that no longer exist", () => {
    const file = actions("auth", `export async function signInAction() { return null; }`);

    expect(
      scan([file], {
        handWritten: [
          "src/features/auth/actions.ts#signInAction",
          "src/features/auth/actions.ts#signOutAction",
        ],
        memberActions: { "src/features/profile/actions.ts#updatePhoneAction": "#99" },
      }).problems,
    ).toEqual([
      "src/features/auth/actions.ts#signOutAction: listed in handWrittenActions but not exported as a function",
      "src/features/profile/actions.ts#updatePhoneAction: listed in memberActionAllowList but not exported as a memberAction",
    ]);
  });

  it("names an actions file that does not parse (E12)", () => {
    const file = actions("things", `export const aAction = operatorAction("aAction", {`);

    expect(scan([file]).problems).toEqual([
      expect.stringMatching(/^src\/features\/things\/actions\.ts: does not parse \(TS\d+/),
    ]);
  });

  it("ignores files that are not actions modules", () => {
    const helper = { path: "src/features/things/helpers.ts", text: "export function x() {}" };

    expect(scan([helper])).toEqual({ problems: [], operatorActionKeys: [] });
  });
});

describe("findUseServerProblems", () => {
  it("fails an actions module without the directive", () => {
    const file = {
      path: "src/features/things/actions.ts",
      text: `import { operatorAction } from "@/server/action-wrappers";\n`,
    };

    expect(findUseServerProblems([file])).toEqual([
      'src/features/things/actions.ts: an actions module must start with "use server"',
    ]);
  });

  it("fails a directive that comes after an import", () => {
    const file = {
      path: "src/features/things/actions.ts",
      text: `import { z } from "zod";\n"use server";\n`,
    };

    expect(findUseServerProblems([file])).toHaveLength(1);
  });

  it("fails the directive in any other file and in a function body", () => {
    const files = [
      { path: "src/server/things.ts", text: `"use server";\nexport async function x() {}\n` },
      {
        path: "src/features/things/components/form.tsx",
        text: `export function Form() {\n  async function save() {\n    "use server";\n  }\n  return <form action={save} />;\n}\n`,
      },
      {
        path: "src/features/things/actions.ts",
        text: `"use server";\nconst inline = async () => {\n  "use server";\n};\n`,
      },
    ];

    expect(findUseServerProblems(files)).toEqual([
      'src/server/things.ts: "use server" is allowed only in src/features/**/actions.ts',
      'src/features/things/components/form.tsx:2: an inline "use server" function is not allowed',
      'src/features/things/actions.ts:2: an inline "use server" function is not allowed',
    ]);
  });

  it("ignores the words in a string or a comment", () => {
    const file = {
      path: "src/server/notes.ts",
      text: `// "use server" belongs in actions.ts\nexport const note = "use server";\n`,
    };

    expect(findUseServerProblems([file])).toEqual([]);
  });
});

describe("classifyRouteFile", () => {
  const guarded = (guard: string) =>
    `import { ${guard} } from "@/server/guards";\nexport default async function Page() {\n  await ${guard}();\n  return null;\n}\n`;

  it.each([
    ["src/app/(operator)/backoffice/page.tsx", "requirePermission", "operator page"],
    ["src/app/(operator)/backoffice/transfers/[id]/page.tsx", "requirePermission", "operator page"],
    ["src/app/(member)/me/page.tsx", "requireMember", "member page"],
    ["src/app/(auth)/sign-in/page.tsx", "redirectIfSignedIn", "sign-in page"],
    ["src/app/(auth)/no-membership/page.tsx", "requireNoMembership", "no-membership page"],
    ["src/app/route.ts", "redirectToLanding", "landing route"],
  ])("accepts %s when it calls %s", (filePath, guard, kind) => {
    expect(classifyRouteFile({ path: filePath, text: guarded(guard) })).toEqual({
      kind,
      problem: null,
    });
  });

  it("fails a guard-less (operator) page", () => {
    const page = {
      path: "src/app/(operator)/backoffice/page.tsx",
      text: `export default function Page() {\n  return null;\n}\n`,
    };

    expect(classifyRouteFile(page)).toEqual({
      kind: "operator page",
      problem:
        "src/app/(operator)/backoffice/page.tsx: an operator page must import requirePermission from @/server/guards and call it",
    });
  });

  it.each([
    ["the wrong guard", guarded("requireMember")],
    [
      "a guard from another module",
      `import { requirePermission } from "./local";\nexport default async function Page() {\n  await requirePermission();\n}\n`,
    ],
    [
      "an imported guard that is never called",
      `import { requirePermission } from "@/server/guards";\nexport default function Page() {\n  return requirePermission;\n}\n`,
    ],
  ])("fails an (operator) page with %s", (_, text) => {
    expect(
      classifyRouteFile({ path: "src/app/(operator)/backoffice/page.tsx", text }).problem,
    ).toBe(
      "src/app/(operator)/backoffice/page.tsx: an operator page must import requirePermission from @/server/guards and call it",
    );
  });

  it("accepts a guard called in a nested component of the same file", () => {
    const page = {
      path: "src/app/(member)/me/page.tsx",
      text: `import { requireMember } from "@/server/guards";\nexport default function Page() {\n  return <Inner />;\n}\nasync function Inner() {\n  await requireMember();\n  return null;\n}\n`,
    };

    expect(classifyRouteFile(page).problem).toBeNull();
  });

  it("fails a (member) layout that imports a query without calling the guard", () => {
    const layout = {
      path: "src/app/(member)/layout.tsx",
      text: `import { listDues } from "@/features/dues/queries";\nexport default async function Layout() {\n  await listDues();\n  return null;\n}\n`,
    };

    expect(classifyRouteFile(layout)).toEqual({
      kind: "panel layout",
      problem:
        "src/app/(member)/layout.tsx: a panel layout that loads a query must import requireMember from @/server/guards and call it",
    });
  });

  it("accepts a panel layout that loads a query after its guard, or loads nothing", () => {
    const withQuery = {
      path: "src/app/(operator)/layout.tsx",
      text: `import { listDues } from "@/features/dues/queries/list";\nimport { requirePermission } from "@/server/guards";\nexport default async function Layout() {\n  await requirePermission();\n  await listDues();\n  return null;\n}\n`,
    };
    const withoutQuery = {
      path: "src/app/(member)/layout.tsx",
      text: `export default function Layout() {\n  return null;\n}\n`,
    };

    expect(classifyRouteFile(withQuery)).toEqual({ kind: "panel layout", problem: null });
    expect(classifyRouteFile(withoutQuery)).toEqual({ kind: "panel layout", problem: null });
  });

  it("accepts the public /healthz route handler", () => {
    expect(
      classifyRouteFile({
        path: "src/app/healthz/route.ts",
        text: "export async function GET() {}",
      }),
    ).toEqual({ kind: "public", problem: null });
  });

  it("fails a / route handler that does not call redirectToLanding (access-landing spec, D40)", () => {
    const handler = {
      path: "src/app/route.ts",
      text: `export async function GET() {
  return Response.json({ ok: true });
}
`,
    };

    expect(classifyRouteFile(handler)).toEqual({
      kind: "landing route",
      problem:
        "src/app/route.ts: a landing route must import redirectToLanding from @/server/guards and call it",
    });
  });

  it.each([
    "src/app/(auth)/reset/page.tsx",
    "src/app/(operator)/backoffice/export/route.ts",
    "src/app/about/page.tsx",
    "src/app/page.tsx",
    "src/app/api/things/route.ts",
  ])("fails the unclassified %s", (filePath) => {
    expect(classifyRouteFile({ path: filePath, text: guarded("requirePermission") })).toEqual({
      kind: "unclassified",
      problem: expect.stringMatching(/^.+: unclassified (page|route); /),
    });
  });

  it("leaves other layouts and non-route files alone", () => {
    expect(classifyRouteFile({ path: "src/app/layout.tsx", text: "" }).problem).toBeNull();
    expect(classifyRouteFile({ path: "src/app/(member)/me/loading.tsx", text: "" })).toEqual({
      kind: "not a route file",
      problem: null,
    });
  });
});

describe("findUnregisteredOperatorActions", () => {
  it("fails on the same export name in two modules when only one is registered", () => {
    const files = ["transfers", "dues"].map((feature) =>
      actions(
        feature,
        `${WRAPPER_IMPORTS}
export const settleAction = operatorAction("settleAction", z.object({}), async () => null);`,
      ),
    );
    const { problems, operatorActionKeys } = scan(files);

    expect(problems).toEqual([]);
    expect(
      findUnregisteredOperatorActions(operatorActionKeys, [
        "src/features/transfers/actions.ts#settleAction",
      ]),
    ).toEqual(["src/features/dues/actions.ts#settleAction"]);
  });

  it("passes when every key is registered, whatever else the registry holds", () => {
    expect(
      findUnregisteredOperatorActions(
        ["src/features/a/actions.ts#xAction"],
        ["src/features/a/actions.ts#xAction", "tests/fixtures.ts#listThings"],
      ),
    ).toEqual([]);
  });
});

describe("the real tree", () => {
  const files = readSourceTree(path.resolve(import.meta.dirname, "../.."));

  it("builds every action with a wrapper, except the two hand-written ones", () => {
    expect(files.map((file) => file.path)).toContain("src/features/auth/actions.ts");
    expect(memberActionAllowList).toEqual({});
    expect(handWrittenActions).toEqual([
      "src/features/auth/actions.ts#signInAction",
      "src/features/auth/actions.ts#signOutAction",
    ]);

    expect(findUnguardedExports(files).problems).toEqual([]);
  });

  it("guards both Transfer pages and wraps createTransferAction (add-transfer spec, AC5)", () => {
    for (const page of [
      "src/app/(operator)/backoffice/transfers/page.tsx",
      "src/app/(operator)/backoffice/transfers/new/page.tsx",
    ]) {
      const file = files.find((candidate) => candidate.path === page);
      expect(file, page).toBeDefined();
      expect(classifyRouteFile(file ?? { path: page, text: "" })).toEqual({
        kind: "operator page",
        problem: null,
      });
    }
    expect(findUnguardedExports(files).operatorActionKeys).toContain(
      "src/features/transfers/actions.ts#createTransferAction",
    );
  });

  it.each([
    "src/app/(operator)/backoffice/transfers/settle/page.tsx",
    "src/app/(operator)/backoffice/transfers/settle/done/page.tsx",
  ])("guards the settle queue's page %s (#87)", (page) => {
    const file = files.find((candidate) => candidate.path === page);
    expect(file, page).toBeDefined();
    expect(classifyRouteFile(file ?? { path: page, text: "" })).toEqual({
      kind: "operator page",
      problem: null,
    });
  });

  it('has "use server" only at the top of actions modules', () => {
    expect(findUseServerProblems(files)).toEqual([]);
  });

  it("guards every page, route handler and data-loading panel layout", () => {
    expect(findUnguardedRouteFiles(files)).toEqual([]);

    const kinds = new Set(files.map((file) => classifyRouteFile(file).kind));
    expect(kinds).toEqual(
      new Set([
        "not a route file",
        "operator page",
        "member page",
        "sign-in page",
        "no-membership page",
        "landing route",
        "public",
        "panel layout",
        "unchecked layout",
      ]),
    );
  });
});
