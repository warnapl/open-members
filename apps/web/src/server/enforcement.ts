// Static enforcement of the server-side guards (operator-only spec, section 3; named-actions
// spec, section 5). Every check
// parses source text with the TypeScript compiler API and never imports application code,
// so `server-only`, Prisma, `next/headers` and `env.ts` play no part (E12). Used by
// `enforcement.test.ts` and by the authorization matrix's registry check.
//
// The checks are syntactic: they confirm that a guard is imported and called, not that it
// runs before data is read. That ordering is a CODE_REVIEW.md item.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

/** A source file by its path relative to `apps/web`, with forward slashes. */
export interface SourceText {
  path: string;
  text: string;
}

/**
 * The only hand-written Server Actions (sign-in spec, Q11). They must stay exported as
 * functions from this module; an entry that no longer exists fails the check.
 */
export const handWrittenActions: readonly string[] = [
  "src/features/auth/actions.ts#signInAction",
  "src/features/auth/actions.ts#signOutAction",
];

/**
 * `memberAction` exports, keyed by `module#export`, with the story that approved each one.
 * The MVP Member panel is read-only, so the list starts empty: an Operator operation wrapped
 * in `memberAction` by mistake fails the check instead of passing silently.
 */
export const memberActionAllowList: Readonly<Record<string, string>> = {};

/**
 * The named actions each Backoffice page and data-loading Backoffice layout must check, by
 * its path (named-actions spec, section 2). The page calls `requirePermission` with exactly
 * these string literals. A page's named actions cannot be derived from its queries: two pages
 * share `countUnsettledTransfers` with different named actions, and the import page loads no
 * query. A new page gets its entry in the same PR; a stale entry fails.
 */
export const backofficeRoutePermissions: Readonly<Record<string, readonly string[]>> = {
  "src/app/(operator)/backoffice/page.tsx": ["transfers.view"],
  "src/app/(operator)/backoffice/members/page.tsx": ["members.view"],
  "src/app/(operator)/backoffice/transfers/page.tsx": ["transfers.view"],
  "src/app/(operator)/backoffice/transfers/new/page.tsx": ["transfers.create"],
  "src/app/(operator)/backoffice/transfers/import/page.tsx": ["transfers.import"],
  "src/app/(operator)/backoffice/transfers/[transferId]/edit/page.tsx": ["transfers.edit"],
  "src/app/(operator)/backoffice/transfers/[transferId]/delete/page.tsx": ["transfers.delete"],
  // The Member picker is part of settling, so not `members.view` too.
  "src/app/(operator)/backoffice/transfers/[transferId]/settle/page.tsx": ["transfers.settle"],
  "src/app/(operator)/backoffice/transfers/settle/page.tsx": ["transfers.settle"],
  "src/app/(operator)/backoffice/transfers/settle/done/page.tsx": ["transfers.settle"],
};

/** The module that declares the named-action catalogue, read as text (never imported). */
export const PERMISSIONS_MODULE_PATH = "src/server/permissions.ts";

const WRAPPERS_MODULE = "@/server/action-wrappers";
const GUARDS_MODULE = "@/server/guards";
const WRAPPERS = ["memberAction", "operatorAction"] as const;
type Wrapper = (typeof WRAPPERS)[number];

export function isActionsFile(filePath: string): boolean {
  return /^src\/features\/(?:.+\/)?actions\.ts$/.test(filePath);
}

function scriptKind(filePath: string): ts.ScriptKind {
  if (/\.tsx$/.test(filePath)) return ts.ScriptKind.TSX;
  if (/\.jsx$/.test(filePath)) return ts.ScriptKind.JSX;
  if (/\.[cm]?js$/.test(filePath)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

type Parsed = { ok: true; source: ts.SourceFile } | { ok: false; problem: string };

function parse(file: SourceText): Parsed {
  const { diagnostics = [] } = ts.transpileModule(file.text, {
    fileName: path.basename(file.path),
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext },
  });
  const syntaxError = diagnostics.find(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
  );
  if (syntaxError) {
    const message = ts.flattenDiagnosticMessageText(syntaxError.messageText, " ");
    return {
      ok: false,
      problem: `${file.path}: does not parse (TS${syntaxError.code}: ${message})`,
    };
  }
  const source = ts.createSourceFile(
    file.path,
    file.text,
    ts.ScriptTarget.ESNext,
    true,
    scriptKind(file.path),
  );
  return { ok: true, source };
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node) ?? []).some((modifier) => modifier.kind === kind)
  );
}

/** Local names of the value imports from `moduleName`, mapped to the imported names. */
function valueImports(source: ts.SourceFile, moduleName: string): Map<string, string> {
  const bindings = new Map<string, string>();
  for (const statement of source.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== moduleName
    ) {
      continue;
    }
    const clause = statement.importClause;
    if (!clause || clause.isTypeOnly) continue;
    const named = clause.namedBindings;
    if (!named || !ts.isNamedImports(named)) continue;
    for (const element of named.elements) {
      if (element.isTypeOnly) continue;
      bindings.set(element.name.text, (element.propertyName ?? element.name).text);
    }
  }
  return bindings;
}

function callsIdentifier(source: ts.SourceFile, localName: string): boolean {
  let found = false;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === localName
    ) {
      found = true;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** Imports `guard` from `@/server/guards` as a value and calls it somewhere in the file. */
function callsGuard(source: ts.SourceFile, guard: string): boolean {
  for (const [local, imported] of valueImports(source, GUARDS_MODULE)) {
    if (imported === guard && callsIdentifier(source, local)) return true;
  }
  return false;
}

/** The argument lists of every call to `localName` in the file. */
function callArguments(source: ts.SourceFile, localName: string): ts.NodeArray<ts.Expression>[] {
  const calls: ts.NodeArray<ts.Expression>[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === localName
    ) {
      calls.push(node.arguments);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return calls;
}

/** The texts of the string literals, or null when any element is not a string literal. */
function stringLiterals(elements: readonly ts.Expression[]): string[] | null {
  const texts: string[] = [];
  for (const element of elements) {
    if (!ts.isStringLiteral(element)) return null;
    texts.push(element.text);
  }
  return texts;
}

function sameNamedActions(left: readonly string[], right: readonly string[]): boolean {
  const sortedLeft = [...left].sort();
  const sortedRight = [...right].sort();
  return (
    sortedLeft.length === sortedRight.length &&
    sortedLeft.every((value, index) => value === sortedRight[index])
  );
}

function quoted(values: readonly string[]): string {
  return values.map((value) => `"${value}"`).join(", ");
}

// ---------------------------------------------------------------------------------------
// The named-action catalogue

/**
 * The named actions of `export const PERMISSIONS = [ … ] as const` in
 * `src/server/permissions.ts`, read from the source text, or null when the file or the
 * array literal of strings is missing.
 */
export function readPermissionCatalogue(files: readonly SourceText[]): string[] | null {
  const file = files.find((candidate) => candidate.path === PERMISSIONS_MODULE_PATH);
  if (!file) return null;
  const parsed = parse(file);
  if (!parsed.ok) return null;
  for (const statement of parsed.source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || declaration.name.text !== "PERMISSIONS") continue;
      let initializer = declaration.initializer;
      if (initializer && ts.isAsExpression(initializer)) initializer = initializer.expression;
      if (!initializer || !ts.isArrayLiteralExpression(initializer)) return null;
      return stringLiterals(initializer.elements);
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------
// Actions

export interface ActionScan {
  /** One line per problem, naming the file or the `module#export`. Empty when clean. */
  problems: string[];
  /** `module#export` of every `operatorAction`, for the authorization registry check. */
  operatorActionKeys: string[];
  /** Each `operatorAction`'s named actions as its source lists them, by `module#export`. */
  operatorActionPermissions: Record<string, string[]>;
}

export interface ActionAllowLists {
  handWritten: readonly string[];
  memberActions: Readonly<Record<string, string>>;
}

function wrapperCall(
  initializer: ts.Expression | undefined,
  wrappers: Map<string, string>,
): { wrapper: Wrapper; call: ts.CallExpression } | null {
  if (!initializer || !ts.isCallExpression(initializer)) return null;
  const callee = initializer.expression;
  if (!ts.isIdentifier(callee)) return null;
  const imported = wrappers.get(callee.text);
  const wrapper = WRAPPERS.find((name) => name === imported);
  return wrapper ? { wrapper, call: initializer } : null;
}

/**
 * Every export of every `src/features/**\/actions.ts` must be
 * `export const <name> = memberAction|operatorAction("<name>", …)`, with the wrapper imported
 * from `@/server/action-wrappers`. Only `handWritten` functions are exempt, and only listed
 * `memberAction` exports may use `memberAction`. Stale list entries fail too. An
 * `operatorAction`'s second argument is a non-empty array literal of named actions from the
 * catalogue (named-actions spec, section 3), by default the one in `src/server/permissions.ts`.
 */
export function findUnguardedExports(
  files: readonly SourceText[],
  allow: ActionAllowLists = {
    handWritten: handWrittenActions,
    memberActions: memberActionAllowList,
  },
  catalogue: readonly string[] | null = readPermissionCatalogue(files),
): ActionScan {
  const problems: string[] = [];
  const operatorActionKeys: string[] = [];
  const operatorActionPermissions: Record<string, string[]> = {};
  let catalogueMissing = false;
  const handWrittenFound = new Set<string>();
  const memberActionsFound = new Set<string>();

  for (const file of files.filter((candidate) => isActionsFile(candidate.path))) {
    const parsed = parse(file);
    if (!parsed.ok) {
      problems.push(parsed.problem);
      continue;
    }
    const { source } = parsed;
    const wrappers = valueImports(source, WRAPPERS_MODULE);
    const key = (name: string) => `${file.path}#${name}`;
    const fail = (name: string, reason: string) => problems.push(`${key(name)}: ${reason}`);

    for (const statement of source.statements) {
      if (ts.isExportAssignment(statement)) {
        problems.push(`${file.path}: a default export is not allowed in an actions module`);
        continue;
      }
      if (ts.isExportDeclaration(statement)) {
        if (statement.isTypeOnly) continue;
        const clause = statement.exportClause;
        if (!clause || !ts.isNamedExports(clause)) {
          problems.push(`${file.path}: a wildcard re-export is not allowed in an actions module`);
          continue;
        }
        for (const element of clause.elements) {
          if (!element.isTypeOnly) fail(element.name.text, "a re-export is not allowed");
        }
        continue;
      }
      if (!hasModifier(statement, ts.SyntaxKind.ExportKeyword)) continue;
      if (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) continue;
      if (hasModifier(statement, ts.SyntaxKind.DefaultKeyword)) {
        problems.push(`${file.path}: a default export is not allowed in an actions module`);
        continue;
      }

      if (ts.isFunctionDeclaration(statement) && statement.name) {
        const name = statement.name.text;
        if (allow.handWritten.includes(key(name))) {
          handWrittenFound.add(key(name));
        } else {
          fail(name, "is not built by memberAction or operatorAction");
        }
        continue;
      }

      if (!ts.isVariableStatement(statement)) {
        problems.push(`${file.path}: an unsupported export at line ${lineOf(source, statement)}`);
        continue;
      }
      const isConst = (statement.declarationList.flags & ts.NodeFlags.Const) !== 0;
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) {
          problems.push(
            `${file.path}: a destructured export at line ${lineOf(source, declaration)} is not allowed`,
          );
          continue;
        }
        const name = declaration.name.text;
        if (!isConst) {
          fail(name, "must be declared with const");
          continue;
        }
        const built = wrapperCall(declaration.initializer, wrappers);
        if (!built) {
          fail(name, `is not built by memberAction or operatorAction from ${WRAPPERS_MODULE}`);
          continue;
        }
        const [literal] = built.call.arguments;
        if (!literal || !ts.isStringLiteral(literal)) {
          fail(name, `${built.wrapper} needs the export name as a string literal`);
          continue;
        }
        if (literal.text !== name) {
          fail(name, `${built.wrapper} is named "${literal.text}" instead of "${name}"`);
          continue;
        }
        if (built.wrapper === "operatorAction") {
          operatorActionKeys.push(key(name));
          const permissions = operatorActionNamedActions(built.call.arguments[1]);
          if (!permissions) {
            fail(
              name,
              "operatorAction needs a non-empty array literal of named actions as its second argument",
            );
            continue;
          }
          operatorActionPermissions[key(name)] = permissions;
          if (!catalogue) {
            catalogueMissing = true;
            continue;
          }
          const unknown = permissions.filter((permission) => !catalogue.includes(permission));
          if (unknown.length > 0) {
            fail(name, `names ${quoted(unknown)}, which the named-action catalogue does not hold`);
          }
        } else if (key(name) in allow.memberActions) {
          memberActionsFound.add(key(name));
        } else {
          fail(name, "memberAction is not on memberActionAllowList; use operatorAction");
        }
      }
    }
  }

  if (catalogueMissing) {
    problems.push(
      `${PERMISSIONS_MODULE_PATH}: the named-action catalogue PERMISSIONS was not found`,
    );
  }
  for (const entry of allow.handWritten) {
    if (!handWrittenFound.has(entry)) {
      problems.push(`${entry}: listed in handWrittenActions but not exported as a function`);
    }
  }
  for (const entry of Object.keys(allow.memberActions)) {
    if (!memberActionsFound.has(entry)) {
      problems.push(`${entry}: listed in memberActionAllowList but not exported as a memberAction`);
    }
  }
  return { problems, operatorActionKeys, operatorActionPermissions };
}

/** The string literals of a non-empty array literal, or null for anything else. */
function operatorActionNamedActions(argument: ts.Expression | undefined): string[] | null {
  if (!argument || !ts.isArrayLiteralExpression(argument) || argument.elements.length === 0) {
    return null;
  }
  return stringLiterals(argument.elements);
}

/**
 * The named actions of every `export const x = operatorAction("x", [ … ], …)` in one file,
 * by `module#export`, whatever the file's path: the authorization matrix also reads its
 * test-only fixtures with it. An unreadable list maps to null.
 */
export function operatorActionPermissionsIn(file: SourceText): Record<string, string[] | null> {
  const parsed = parse(file);
  if (!parsed.ok) throw new Error(parsed.problem);
  const wrappers = valueImports(parsed.source, WRAPPERS_MODULE);
  const found: Record<string, string[] | null> = {};
  for (const statement of parsed.source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    if (!hasModifier(statement, ts.SyntaxKind.ExportKeyword)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name)) continue;
      const built = wrapperCall(declaration.initializer, wrappers);
      if (built?.wrapper !== "operatorAction") continue;
      found[`${file.path}#${declaration.name.text}`] = operatorActionNamedActions(
        built.call.arguments[1],
      );
    }
  }
  return found;
}

function lineOf(source: ts.SourceFile, node: ts.Node): number {
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
}

// ---------------------------------------------------------------------------------------
// "use server"

function directivesOf(statements: ts.NodeArray<ts.Statement>): string[] {
  const directives: string[] = [];
  for (const statement of statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) break;
    directives.push(statement.expression.text);
  }
  return directives;
}

/** Lines of every `"use server"` directive in function bodies, not counting the file's own. */
function inlineUseServerLines(source: ts.SourceFile): number[] {
  const lines: number[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node) && "body" in node && node.body && ts.isBlock(node.body)) {
      if (directivesOf(node.body.statements).includes("use server")) {
        lines.push(lineOf(source, node));
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return lines;
}

/**
 * Every `src/features/**\/actions.ts` starts with `"use server"`, and no other file, nor any
 * function body, has the directive: inline Server Actions would escape the action check.
 */
export function findUseServerProblems(files: readonly SourceText[]): string[] {
  const problems: string[] = [];
  for (const file of files) {
    const actions = isActionsFile(file.path);
    if (!actions && !file.text.includes("use server")) continue;
    const parsed = parse(file);
    if (!parsed.ok) {
      problems.push(parsed.problem);
      continue;
    }
    const { source } = parsed;
    const fileLevel = directivesOf(source.statements).includes("use server");
    if (actions && !fileLevel) {
      problems.push(`${file.path}: an actions module must start with "use server"`);
    }
    if (!actions && fileLevel) {
      problems.push(`${file.path}: "use server" is allowed only in src/features/**/actions.ts`);
    }
    for (const line of inlineUseServerLines(source)) {
      problems.push(`${file.path}:${line}: an inline "use server" function is not allowed`);
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------------------
// Pages, route handlers and panel layouts (Q5)

export type RouteFileKind =
  | "operator page"
  | "member page"
  | "sign-in page"
  | "no-membership page"
  | "landing route"
  | "public"
  | "panel layout"
  | "unchecked layout"
  | "unclassified"
  | "not a route file";

export interface RouteFileCheck {
  kind: RouteFileKind;
  /** Why the file fails its class, or null when it passes. */
  problem: string | null;
}

const PUBLIC_ROUTE_FILES = ["src/app/healthz/route.ts"];
const EXACT_PAGES: Record<string, { kind: RouteFileKind; guard: string }> = {
  "src/app/(auth)/sign-in/page.tsx": { kind: "sign-in page", guard: "redirectIfSignedIn" },
  "src/app/(auth)/no-membership/page.tsx": {
    kind: "no-membership page",
    guard: "requireNoMembership",
  },
  // `/` is public (no session needed) but only redirects, through its guard (D40).
  "src/app/route.ts": { kind: "landing route", guard: "redirectToLanding" },
};
const PERMISSION_GUARD = "requirePermission";
const PANEL_GROUPS: Record<string, { page: RouteFileKind; guard: string }> = {
  "(operator)": { page: "operator page", guard: PERMISSION_GUARD },
  "(member)": { page: "member page", guard: "requireMember" },
};
const QUERIES_IMPORT = /(?:^|\/)features\/(?:.+\/)?queries(?:\/|\.|$)/;

function importsQueries(source: ts.SourceFile): boolean {
  return source.statements.some(
    (statement) =>
      (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) &&
      statement.moduleSpecifier !== undefined &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      QUERIES_IMPORT.test(statement.moduleSpecifier.text),
  );
}

/**
 * Classifies a file under `src/app` and checks that it calls its class's guard. A Backoffice
 * page, or a Backoffice layout that loads a query, must also call `requirePermission` with
 * exactly the named actions `routePermissions` lists for its path.
 */
export function classifyRouteFile(
  file: SourceText,
  routePermissions: Readonly<Record<string, readonly string[]>> = backofficeRoutePermissions,
): RouteFileCheck {
  const match = /^src\/app\/(?:(.*)\/)?(page|route|layout)\.[cm]?[jt]sx?$/.exec(file.path);
  if (!match) return { kind: "not a route file", problem: null };
  const segments = match[1] ? match[1].split("/") : [];
  const role = match[2];
  const panel = segments[0] ? PANEL_GROUPS[segments[0]] : undefined;

  if (role === "layout" && !panel) return { kind: "unchecked layout", problem: null };
  if (PUBLIC_ROUTE_FILES.includes(file.path)) return { kind: "public", problem: null };

  const exact = EXACT_PAGES[file.path];
  const expected =
    exact ??
    (panel && role === "page" ? { kind: panel.page, guard: panel.guard } : undefined) ??
    (panel && role === "layout"
      ? { kind: "panel layout" as const, guard: panel.guard }
      : undefined);
  if (!expected) {
    return {
      kind: "unclassified",
      problem: `${file.path}: unclassified ${role}; add it to a guarded group or the public list in enforcement.ts`,
    };
  }

  const parsed = parse(file);
  if (!parsed.ok) return { kind: expected.kind, problem: parsed.problem };
  if (expected.kind === "panel layout" && !importsQueries(parsed.source)) {
    return { kind: "panel layout", problem: null };
  }
  if (callsGuard(parsed.source, expected.guard)) {
    const problem =
      expected.guard === PERMISSION_GUARD
        ? namedActionProblem(file.path, parsed.source, routePermissions)
        : null;
    return { kind: expected.kind, problem };
  }
  const what =
    expected.kind === "panel layout"
      ? "a panel layout that loads a query"
      : `${/^[aeiou]/.test(expected.kind) ? "an" : "a"} ${expected.kind}`;
  return {
    kind: expected.kind,
    problem: `${file.path}: ${what} must import ${expected.guard} from ${GUARDS_MODULE} and call it`,
  };
}

/** Every `requirePermission(…)` call of the file lists exactly the path's named actions. */
function namedActionProblem(
  filePath: string,
  source: ts.SourceFile,
  routePermissions: Readonly<Record<string, readonly string[]>>,
): string | null {
  const expected = routePermissions[filePath];
  if (!expected) {
    return `${filePath}: has no entry in backofficeRoutePermissions in enforcement.ts`;
  }
  for (const [local, imported] of valueImports(source, GUARDS_MODULE)) {
    if (imported !== PERMISSION_GUARD) continue;
    for (const args of callArguments(source, local)) {
      const listed = stringLiterals(args);
      if (!listed || !sameNamedActions(listed, expected)) {
        return `${filePath}: requirePermission must be called with exactly ${quoted(expected)} (backofficeRoutePermissions)`;
      }
    }
  }
  return null;
}

/**
 * Runs `classifyRouteFile` over every file and returns the problems, and each entry of
 * `routePermissions` without a file.
 */
export function findUnguardedRouteFiles(
  files: readonly SourceText[],
  routePermissions: Readonly<Record<string, readonly string[]>> = backofficeRoutePermissions,
): string[] {
  const problems = files.flatMap((file) => classifyRouteFile(file, routePermissions).problem ?? []);
  const paths = new Set(files.map((file) => file.path));
  for (const entry of Object.keys(routePermissions)) {
    if (!paths.has(entry)) {
      problems.push(`${entry}: listed in backofficeRoutePermissions but there is no such file`);
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------------------
// Authorization registry (section 4)

/** `operatorAction` keys missing from the authorization matrix's registry. */
export function findUnregisteredOperatorActions(
  operatorActionKeys: readonly string[],
  registryKeys: readonly string[],
): string[] {
  const registered = new Set(registryKeys);
  return operatorActionKeys.filter((key) => !registered.has(key));
}

// ---------------------------------------------------------------------------------------
// The real tree

const SOURCE_EXTENSION = /\.(?:[cm]?[jt]sx?)$/;

/** Reads every source file under `apps/web/src`, with paths relative to `appRoot`. */
export function readSourceTree(appRoot: string): SourceText[] {
  const srcDir = path.join(appRoot, "src");
  return readdirSync(srcDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && SOURCE_EXTENSION.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name))
    .map((absolute) => path.relative(appRoot, absolute).split(path.sep).join("/"))
    .sort()
    .map((relative) => ({
      path: relative,
      text: readFileSync(path.join(appRoot, relative), "utf8"),
    }));
}
