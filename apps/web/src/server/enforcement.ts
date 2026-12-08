// Static enforcement of the server-side guards (operator-only spec, section 3). Every check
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

// ---------------------------------------------------------------------------------------
// Actions

export interface ActionScan {
  /** One line per problem, naming the file or the `module#export`. Empty when clean. */
  problems: string[];
  /** `module#export` of every `operatorAction`, for the authorization registry check. */
  operatorActionKeys: string[];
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
 * `memberAction` exports may use `memberAction`. Stale list entries fail too.
 */
export function findUnguardedExports(
  files: readonly SourceText[],
  allow: ActionAllowLists = {
    handWritten: handWrittenActions,
    memberActions: memberActionAllowList,
  },
): ActionScan {
  const problems: string[] = [];
  const operatorActionKeys: string[] = [];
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
        } else if (key(name) in allow.memberActions) {
          memberActionsFound.add(key(name));
        } else {
          fail(name, "memberAction is not on memberActionAllowList; use operatorAction");
        }
      }
    }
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
  return { problems, operatorActionKeys };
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
const PANEL_GROUPS: Record<string, { page: RouteFileKind; guard: string }> = {
  "(operator)": { page: "operator page", guard: "requirePermission" },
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

/** Classifies a file under `src/app` and checks that it calls its class's guard. */
export function classifyRouteFile(file: SourceText): RouteFileCheck {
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
  if (callsGuard(parsed.source, expected.guard)) return { kind: expected.kind, problem: null };
  const what =
    expected.kind === "panel layout"
      ? "a panel layout that loads a query"
      : `${/^[aeiou]/.test(expected.kind) ? "an" : "a"} ${expected.kind}`;
  return {
    kind: expected.kind,
    problem: `${file.path}: ${what} must import ${expected.guard} from ${GUARDS_MODULE} and call it`,
  };
}

/** Runs `classifyRouteFile` over every file and returns the problems. */
export function findUnguardedRouteFiles(files: readonly SourceText[]): string[] {
  return files.flatMap((file) => classifyRouteFile(file).problem ?? []);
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
