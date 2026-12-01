import { APPEARANCE_CHANGE_EVENT, type AppearanceHost } from "./appearance";

/** The real browser behind `AppearanceHost`. Call it only in the browser (effects, handlers). */
export function browserHost(): AppearanceHost {
  return {
    root: document.documentElement,
    // A getter, because reading `localStorage` itself throws when storage is blocked.
    storage: () => window.localStorage,
    dispatch: (appearance) =>
      window.dispatchEvent(new CustomEvent(APPEARANCE_CHANGE_EVENT, { detail: appearance })),
  };
}
