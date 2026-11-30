import { describe, expect, it } from "vitest";
import { normalizeNameText } from "./member-suggestion.ts";

// Synthetic values only (engineering standards, principle 5).
describe("normalizeNameText", () => {
  it.each<[string, string, string]>([
    ["drops Polish diacritics", "Wiśniewski Kuba", "wisniewski kuba"],
    ["maps ł and Ł, which NFD keeps whole", "Michalski Łukasz", "michalski lukasz"],
    ["folds every Polish letter", "ĄĆĘŁŃÓŚŹŻ ąćęłńóśźż", "acelnoszz acelnoszz"],
    ["ignores case", "ZOFIA KAMIŃSKA", "zofia kaminska"],
    ["drops a decomposed accent too", "Kamińska", "kaminska"],
    ["turns a run of non-letters into one space", "Nowak Ewa (#0001)", "nowak ewa"],
    ["treats a dot after an initial as a separator", "Z. Kamińska", "z kaminska"],
    ["collapses and trims whitespace", "  Nowak \t  Ewa \n", "nowak ewa"],
    ["keeps a hyphenated surname as two words", "Nowak-Jeziorańska", "nowak jezioranska"],
    ["returns an empty string for no letters", " 0001 – #", ""],
  ])("%s", (_name, text, expected) => {
    expect(normalizeNameText(text)).toBe(expected);
  });

  it("matches a bank's diacritic-free capitals to the Member's name", () => {
    expect(normalizeNameText("ZOFIA KAMINSKA")).toBe(normalizeNameText("Zofia Kamińska"));
  });
});
