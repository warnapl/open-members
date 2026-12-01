// The appearance choice (appearance-switch spec, #101). Pure: no DOM, no storage.

export type Appearance = "light" | "dark" | "system";

/** The order of the „Wygląd” button. From the default Systemowy the first press gives Jasny. */
export const APPEARANCE_CYCLE: readonly Appearance[] = ["light", "dark", "system"];

export function nextAppearance(current: Appearance): Appearance {
  return APPEARANCE_CYCLE[(APPEARANCE_CYCLE.indexOf(current) + 1) % APPEARANCE_CYCLE.length]!;
}

/** Anything other than an explicit `light` or `dark` (missing, tampered) is Systemowy. */
export function parseStoredAppearance(value: unknown): Appearance {
  return value === "light" || value === "dark" ? value : "system";
}

/** The attribute on `<html>` that carries an explicit choice. Absent means Systemowy. */
export const THEME_ATTRIBUTE = "data-theme";

/** `om-appearance:{key}` holds an account's choice; `om-appearance:last` the last key. */
export const STORAGE_PREFIX = "om-appearance:";
export const LAST_KEY_STORAGE = `${STORAGE_PREFIX}last`;

export function choiceStorageKey(accountKey: string): string {
  return STORAGE_PREFIX + accountKey;
}

/** Dispatched on `window` after the choice changes in this tab. */
export const APPEARANCE_CHANGE_EVENT = "om-appearance-change";

/** The Polish names: the visible value and, in lower case, the announcement. */
export const APPEARANCE_LABELS: Record<Appearance, string> = {
  light: "Jasny",
  dark: "Ciemny",
  system: "Systemowy",
};

export function appearanceAnnouncement(appearance: Appearance): string {
  return `Wygląd: ${APPEARANCE_LABELS[appearance].toLowerCase()}`;
}

/** Only the workspaces apply a saved choice; `/members` or `/meetings` are not `/me`. */
export function isWorkspacePath(path: string): boolean {
  return (
    path === "/me" ||
    path === "/backoffice" ||
    path.startsWith("/me/") ||
    path.startsWith("/backoffice/")
  );
}

/** The parts of the browser the appearance code touches, so tests can pass stubs. */
export interface AppearanceHost {
  root: {
    getAttribute(name: string): string | null;
    setAttribute(name: string, value: string): void;
    removeAttribute(name: string): void;
  };
  storage: () => Pick<Storage, "getItem" | "setItem" | "removeItem">;
  dispatch?: (appearance: Appearance) => void;
}

/** Sets or clears the attribute. Only the two literal values are ever written. */
export function applyAppearance(host: Pick<AppearanceHost, "root">, appearance: Appearance) {
  if (appearance === "system") host.root.removeAttribute(THEME_ATTRIBUTE);
  else host.root.setAttribute(THEME_ATTRIBUTE, appearance);
}

/** The account's saved choice; storage that throws reads as Systemowy. */
export function readAppearance(host: Pick<AppearanceHost, "storage">, accountKey: string) {
  try {
    return parseStoredAppearance(host.storage().getItem(choiceStorageKey(accountKey)));
  } catch {
    return "system";
  }
}

/**
 * The one way the choice changes: store it (Systemowy forgets it), apply it, and tell the
 * page's `AppearanceSync`. A storage failure still changes the current page view.
 */
export function setAppearance(host: AppearanceHost, accountKey: string, appearance: Appearance) {
  try {
    const storage = host.storage();
    if (appearance === "system") storage.removeItem(choiceStorageKey(accountKey));
    else storage.setItem(choiceStorageKey(accountKey), appearance);
  } catch {
    // Not remembered (blocked storage, private-mode quota), but still applied below.
  }
  applyAppearance(host, appearance);
  host.dispatch?.(appearance);
}

/**
 * A press of the „Wygląd” button: the next choice after the one on the page now. It reads
 * the page, not storage, so the cycle still moves when storage is blocked.
 */
export function pressAppearance(host: AppearanceHost, accountKey: string): Appearance {
  const next = nextAppearance(parseStoredAppearance(host.root.getAttribute(THEME_ATTRIBUTE)));
  setAppearance(host, accountKey, next);
  return next;
}

/** On a workspace mount: apply the account's choice and record it as the last account. */
export function syncAppearance(host: AppearanceHost, accountKey: string): Appearance {
  const appearance = readAppearance(host, accountKey);
  applyAppearance(host, appearance);
  try {
    host.storage().setItem(LAST_KEY_STORAGE, accountKey);
  } catch {
    // The head script then cannot apply it on the next full load; the sync still does.
  }
  return appearance;
}
