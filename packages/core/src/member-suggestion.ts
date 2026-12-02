// Matching a Transfer's title and Sender to Members (#87,
// .ai/specs/2026-11-30-settlement-suggest-and-next.md, Architecture › Core). The settle form
// searches with `normalizeNameText`; `suggestSettlement` proposes the Members a Transfer pays
// for and, only when the match is unambiguous and whole, the rows to fill in (Q2, Q3).

import { offerAllocation } from "./allocation-offer.ts";
import type { CurrencyCode } from "./currency.ts";
import type { DuesLedger, SpreadRow } from "./dues-ledger.ts";
import type { DuesYear } from "./dues-year.ts";
import type { MemberId } from "./ids.ts";
import type { Money } from "./money.ts";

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

/** The Transfer as the suggestion reads it. */
export interface SuggestionTransfer {
  readonly title: string;
  readonly sender: string;
  readonly amount: Money;
  readonly currency: CurrencyCode;
}

/** One Member of the Organization. Operator-only accounts are not Members (D37). */
export interface SuggestionMember {
  readonly id: MemberId;
  readonly firstName: string;
  readonly lastName: string;
}

/** One earlier settled Transfer of the Organization: its Sender and the Members it paid for. */
export interface SettledSender {
  readonly sender: string;
  readonly memberIds: readonly MemberId[];
}

/** The dues the fill rule offers from (R04, R05, R09). */
export interface SuggestionLedgers {
  /** The Rate schedule's currency. */
  readonly currency: CurrencyCode;
  ledger(id: MemberId): DuesLedger | null;
}

/** Why a Member is suggested, shown to the Operator in words. */
export type SuggestionReason =
  | { readonly code: "name_in_title" }
  | { readonly code: "name_in_sender" }
  /** `count` earlier Transfers from the same Sender were settled to this Member. */
  | { readonly code: "sender_history"; readonly count: number }
  /** The surname alone, in the title or the Sender: never filled in. */
  | { readonly code: "surname_only"; readonly field: "title" | "sender" }
  /** A name that matches this Member and at least one other. */
  | { readonly code: "ambiguous" };

export interface SuggestionCandidate {
  readonly memberId: MemberId;
  readonly reasons: readonly SuggestionReason[];
}

export interface SuggestionFill {
  readonly memberId: MemberId;
  readonly reasons: readonly SuggestionReason[];
  /** Positive amounts, oldest year first. */
  readonly rows: readonly SpreadRow[];
}

export type SuggestionOutcome =
  | "filled"
  | "ambiguous"
  | "not_whole"
  | "currency_mismatch"
  /**
   * Candidates exist, but none qualifies for filling, or one Member's amount would spread over
   * several years while another Member is also a candidate.
   */
  | "candidates_only"
  /** No candidates. */
  | "none";

export interface MemberSuggestion {
  /** At most `SUGGESTION_CANDIDATE_LIMIT`, strongest first. */
  readonly candidates: readonly SuggestionCandidate[];
  /** The rows to fill in, by Member in order of first mention; `null` unless `filled`. */
  readonly fill: readonly SuggestionFill[] | null;
  readonly outcome: SuggestionOutcome;
}

export const SUGGESTION_CANDIDATE_LIMIT = 5;

/** Orders every title mention before every Sender mention; fields are far shorter. */
const MENTION_FIELD_STRIDE = 1_000_000;

type Field = "title" | "sender";

/** A word of a title or Sender. */
interface Token {
  readonly word: string;
  /** A one-letter word directly followed by „.”, so the conjunction „i” never counts. */
  readonly initial: boolean;
  /** Words of one segment may form a span; punctuation and digits start a new one. */
  readonly segment: number;
}

/**
 * What may stand between two words of one span: spaces, a hyphen or an apostrophe. Anything
 * else — a comma, a dot after a whole word, a digit, a bracket — ends the span, so
 * „Jan Kowalski, Ewa Nowak” never pairs „Kowalski Ewa”.
 */
const WITHIN_SPAN = /^[\s\-'’]*$/u;

/** The surname triples (Q2): „Kowalski”, „Kowalska” and „Kowalscy” are one surname. */
const SURNAME_TRIPLES: readonly (readonly [string, string, string])[] = [
  ["dzki", "dzka", "dzcy"],
  ["cki", "cka", "ccy"],
  ["ski", "ska", "scy"],
];

/**
 * A normalized surname word's family: its stem plus a marker for its triple, or the word
 * itself. Other declensions („Nowakowie”) and diminutives (Kuba ↔ Jakub) do not match.
 */
function surnameFamily(word: string): string {
  for (const triple of SURNAME_TRIPLES) {
    for (const ending of triple) {
      if (word.length > ending.length + 1 && word.endsWith(ending)) {
        return `${word.slice(0, -ending.length)}+${triple[0]}`;
      }
    }
  }
  return word;
}

function tokensOf(text: string): Token[] {
  const tokens: Token[] = [];
  const normalized = text.normalize("NFC");
  let segment = 0;
  // Where the text after the previous word starts, and whether a dot there ended it.
  let gapStart = 0;
  let endedByDot = false;
  for (const match of normalized.matchAll(/(\p{L}+)(\.)?/gu)) {
    const word = normalizeNameText(match[1] ?? "");
    if (word === "") continue;
    const initial = word.length === 1 && match[2] === ".";
    const gap = normalized.slice(gapStart, match.index);
    if (tokens.length > 0 && (endedByDot || !WITHIN_SPAN.test(gap))) segment++;
    tokens.push({ word, initial, segment });
    gapStart = match.index + match[0].length;
    endedByDot = match[2] === "." && !initial;
  }
  return tokens;
}

/** A Member's name as spans compare it. */
interface MemberName {
  readonly index: number;
  readonly member: SuggestionMember;
  /** The first word of the first name. */
  readonly given: string;
  /** The families of the surname's words: „Nowak-Jeziorańska” has two. */
  readonly families: ReadonlySet<string>;
}

function memberName(member: SuggestionMember, index: number): MemberName {
  const surname = normalizeNameText(member.lastName).split(" ").filter(Boolean);
  return {
    index,
    member,
    given: normalizeNameText(member.firstName).split(" ")[0] ?? "",
    families: new Set(surname.map(surnameFamily)),
  };
}

function givenMatches(token: Token, name: MemberName): boolean {
  if (name.given === "") return false;
  return token.initial ? name.given.startsWith(token.word) : token.word === name.given;
}

/** Whether `first` and `last` name the Member, the surname in either position. */
function spanMatches(first: Token, last: Token, name: MemberName): boolean {
  const named = (given: Token, surname: Token) =>
    !surname.initial && name.families.has(surnameFamily(surname.word)) && givenMatches(given, name);
  return named(first, last) || named(last, first);
}

/** A span of one field and the Members it names. */
interface Span {
  readonly at: number;
  readonly matched: readonly MemberName[];
}

/**
 * The spans of one field that name anyone: each pair of adjacent words, and „A i B S”, which
 * gives „A S” (its „B S” is an adjacent pair), all within one segment. Words outside one
 * span never combine.
 */
function spansOf(tokens: readonly Token[], names: readonly MemberName[]): Span[] {
  const pairs: [Token, Token, number][] = [];
  const together = (from: number, to: number) => tokens[from]!.segment === tokens[to]!.segment;
  for (let at = 0; at + 1 < tokens.length; at++) {
    if (together(at, at + 1)) pairs.push([tokens[at]!, tokens[at + 1]!, at]);
  }
  for (let at = 0; at + 3 < tokens.length; at++) {
    const conjunction = tokens[at + 1]!;
    if (conjunction.word === "i" && !conjunction.initial && together(at, at + 3)) {
      pairs.push([tokens[at]!, tokens[at + 3]!, at]);
    }
  }
  return pairs
    .map(([first, last, at]) => ({
      at,
      matched: names.filter((name) => spanMatches(first, last, name)),
    }))
    .filter((span) => span.matched.length > 0)
    .sort((left, right) => left.at - right.at);
}

/** What the title, the Sender and the history say about one Member. */
interface Evidence {
  readonly name: MemberName;
  named: Set<Field>;
  surnameOnly: Set<Field>;
  ambiguous: boolean;
  history: number;
  /** Where the Member is first named unambiguously: title before Sender. */
  firstMention: number;
}

function reasonsOf(evidence: Evidence): SuggestionReason[] {
  const reasons: SuggestionReason[] = [];
  if (evidence.named.has("title")) reasons.push({ code: "name_in_title" });
  if (evidence.named.has("sender")) reasons.push({ code: "name_in_sender" });
  if (evidence.history > 0) reasons.push({ code: "sender_history", count: evidence.history });
  if (evidence.surnameOnly.has("title")) reasons.push({ code: "surname_only", field: "title" });
  if (evidence.surnameOnly.has("sender")) reasons.push({ code: "surname_only", field: "sender" });
  if (evidence.ambiguous) reasons.push({ code: "ambiguous" });
  return reasons;
}

/** The Members earlier Transfers from this Sender were settled to, and whether they agree. */
function senderHistory(
  sender: string,
  history: readonly SettledSender[],
  known: ReadonlyMap<MemberId, MemberName>,
): { counts: Map<MemberId, number>; consistentSet: MemberName[] | null } {
  const key = normalizeNameText(sender);
  const counts = new Map<MemberId, number>();
  const sets: string[] = [];
  let first: MemberName[] = [];
  if (key === "") return { counts, consistentSet: null };
  for (const entry of history) {
    if (normalizeNameText(entry.sender) !== key) continue;
    const members = [...new Set(entry.memberIds)]
      .map((id) => known.get(id))
      .filter((name): name is MemberName => name !== undefined)
      .sort((left, right) => left.index - right.index);
    for (const name of members) {
      counts.set(name.member.id, (counts.get(name.member.id) ?? 0) + 1);
    }
    if (sets.length === 0) first = members;
    sets.push(members.map((name) => name.member.id).join(" "));
  }
  const consistent = sets.length > 0 && first.length > 0 && sets.every((set) => set === sets[0]);
  return { counts, consistentSet: consistent ? first : null };
}

/**
 * The rows that settle `amount` for `set`, or null when they do not cover it whole (Q3).
 * One Member: the amount spread over their owing years, oldest first. Several: one offered
 * row each, capped at the running remainder. Every Member must get a positive row.
 */
function fillRows(
  set: readonly MemberName[],
  amount: Money,
  ledgers: SuggestionLedgers,
  lastYear: DuesYear,
): { name: MemberName; rows: SpreadRow[] }[] | null {
  let remainder = amount as number;
  const filled: { name: MemberName; rows: SpreadRow[] }[] = [];
  for (const name of set) {
    const ledger = ledgers.ledger(name.member.id);
    if (!ledger) return null;
    const rows: SpreadRow[] = [];
    let after: DuesYear | null = null;
    do {
      const offer = offerAllocation(ledger, after, remainder as Money, lastYear);
      if (offer === null || offer.amount === 0) break;
      rows.push(offer);
      remainder -= offer.amount;
      after = offer.year;
    } while (set.length === 1 && remainder > 0);
    if (rows.length === 0) return null;
    filled.push({ name, rows });
  }
  return remainder === 0 ? filled : null;
}

/**
 * Q2, Q3: the Members the Transfer's title and Sender name, and the Members earlier Transfers
 * from the same Sender were settled to, as candidates with their reasons; and the rows to
 * fill in when the match is unambiguous and whole. The amount never adds a Member; it only
 * decides whether a set fits. A membership number in a title is not evidence.
 *
 * `members` come in the order the picker lists them, which also breaks ties. The fill rule:
 * the Members the title names unambiguously, in order of first mention; when it names nobody,
 * those the Sender names; else a consistent Sender history's set. Refused as `ambiguous` when
 * any span names several Members, as `currency_mismatch` when the Transfer is not in the Rate
 * schedule's currency, as `not_whole` unless the offered rows give every Member a positive
 * amount and add up to it, and as `candidates_only` when one Member's amount spreads over
 * several years while another Member is a candidate too.
 */
export function suggestSettlement(
  transfer: SuggestionTransfer,
  members: readonly SuggestionMember[],
  history: readonly SettledSender[],
  ledgers: SuggestionLedgers,
  lastYear: DuesYear,
): MemberSuggestion {
  const names = members.map(memberName);
  const known = new Map(names.map((name) => [name.member.id, name]));
  const evidence = new Map<MemberId, Evidence>();
  const evidenceOf = (name: MemberName): Evidence => {
    let entry = evidence.get(name.member.id);
    if (!entry) {
      entry = {
        name,
        named: new Set(),
        surnameOnly: new Set(),
        ambiguous: false,
        history: 0,
        firstMention: Number.POSITIVE_INFINITY,
      };
      evidence.set(name.member.id, entry);
    }
    return entry;
  };

  let ambiguous = false;
  const fields: [Field, string][] = [
    ["title", transfer.title],
    ["sender", transfer.sender],
  ];
  for (const [fieldIndex, [field, text]] of fields.entries()) {
    const tokens = tokensOf(text);
    const inSpan = new Set<MemberId>();
    for (const span of spansOf(tokens, names)) {
      for (const name of span.matched) inSpan.add(name.member.id);
      if (span.matched.length > 1) {
        ambiguous = true;
        for (const name of span.matched) evidenceOf(name).ambiguous = true;
        continue;
      }
      const entry = evidenceOf(span.matched[0]!);
      entry.named.add(field);
      entry.firstMention = Math.min(
        entry.firstMention,
        fieldIndex * MENTION_FIELD_STRIDE + span.at,
      );
    }
    const families = new Set(
      tokens.filter((token) => !token.initial).map((token) => surnameFamily(token.word)),
    );
    for (const name of names) {
      if (inSpan.has(name.member.id)) continue;
      if ([...name.families].some((family) => families.has(family))) {
        evidenceOf(name).surnameOnly.add(field);
      }
    }
  }

  const { counts, consistentSet } = senderHistory(transfer.sender, history, known);
  for (const [id, count] of counts) {
    const name = known.get(id);
    if (name) evidenceOf(name).history = count;
  }

  const ranked = [...evidence.values()].sort(
    (left, right) =>
      Number(right.named.size > 0) - Number(left.named.size > 0) ||
      right.history - left.history ||
      left.name.index - right.name.index,
  );
  const candidates = ranked
    .slice(0, SUGGESTION_CANDIDATE_LIMIT)
    .map((entry) => ({ memberId: entry.name.member.id, reasons: reasonsOf(entry) }));

  const refuse = (outcome: SuggestionOutcome): MemberSuggestion => ({
    candidates,
    fill: null,
    outcome,
  });
  // The title decides: a Sender who is a Member may be paying for the Members it names.
  const namedIn = (field: Field) =>
    [...evidence.values()]
      .filter((entry) => entry.named.has(field))
      .sort((left, right) => left.firstMention - right.firstMention)
      .map((entry) => entry.name);
  let set = namedIn("title");
  if (set.length === 0) set = namedIn("sender");
  if (set.length === 0 && consistentSet) set = consistentSet;

  if (ambiguous) return refuse("ambiguous");
  if (transfer.currency !== ledgers.currency) return refuse("currency_mismatch");
  if (set.length === 0) return refuse(candidates.length > 0 ? "candidates_only" : "none");

  const rows = fillRows(set, transfer.amount, ledgers, lastYear);
  if (!rows) return refuse("not_whole");
  // One Member over several years competes with another candidate, who may be the one the
  // rest of the amount is for: the Operator chooses.
  const spread = rows.length === 1 && rows[0]!.rows.length > 1;
  if (spread && evidence.size > 1) return refuse("candidates_only");
  return {
    candidates,
    fill: rows.map(({ name, rows: memberRows }) => ({
      memberId: name.member.id,
      reasons: reasonsOf(evidenceOf(name)),
      rows: memberRows,
    })),
    outcome: "filled",
  };
}
