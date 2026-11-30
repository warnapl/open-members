// Matching a Transfer's title and Sender to Members (#87). Phase 1 ships the name
// normalization the settle form's Member search uses; the suggestion itself follows in
// Phase 3 of the spec (.ai/specs/2026-11-30-settlement-suggest-and-next.md).

/** Letters NFD leaves whole; each maps to its base letter before the marks are dropped. */
const UNDECOMPOSED: Readonly<Record<string, string>> = { ł: "l", Ł: "L" };

/**
 * A name as search compares it: diacritics removed (NFD, combining marks dropped, „ł” as
 * „l”), lower case, and every run of characters that are not letters as one space, trimmed.
 * „Wiśniewski Kuba (#0002)” → „wisniewski kuba”, so „lukasz” finds „Łukasz”.
 *
 * Kept apart from the import's duplicate key (D28, `transferMatchKey`), which deliberately
 * keeps Polish letters. `toLowerCase()` is locale-independent.
 */
export function normalizeNameText(text: string): string {
  return text
    .replace(/[łŁ]/gu, (letter) => UNDECOMPOSED[letter] ?? letter)
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/\P{L}+/gu, " ")
    .trim();
}
