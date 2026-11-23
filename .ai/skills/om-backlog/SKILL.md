---
name: om-backlog
description: Repo-local extension of om-backlog for open-members. Replaces numeric E01-S02-T01 ids with readable slug paths in bracketed titles. Everything not covered here follows the installed om-backlog skill.
---

# om-backlog: open-members extension

This file extends `.agents/skills/om-backlog/SKILL.md`. Where they conflict, this
file wins. It changes only how ids look and how they are allocated, matched, and
moved. It keeps the readiness check, the dedupe pass, the confirmation stop, and
every other safety rule from the installed skill.

**Replaces upstream:** `references/backlog-tree.md` §Ids and the `E{nn}` names in
§From a product brief and §The research variant; `references/identity.md`
§Allocate only genuinely new ids; the `--title "<id> — <title>"` format and the
`Depends on:` format in `references/filing.md`; the `--prefix` and `--epic`
arguments in `SKILL.md`. Check these sections when an upgrade changes them.

## Ids

An id is a slug path with one, two, or three parts:

| Item          | Id                                   | Title                                                         |
| ------------- | ------------------------------------ | ------------------------------------------------------------- |
| Epic          | `dues`                               | `[dues] Members' dues are tracked and settled`                |
| Story         | `dues/record-payment`                | `[dues/record-payment] Treasurer records a member's payment`  |
| Story task    | `dues/record-payment/migrate-ledger` | `[dues/record-payment/migrate-ledger] Ledger table migration` |
| Research task | `discovery/interview-treasurers`     | `[discovery/interview-treasurers] Interview three treasurers` |

- Each part is kebab-case, one to three words, matching `^[a-z0-9]+(-[a-z0-9]+)*$`.
  Choose words that name the outcome, not its position (no `part-2`, `first`, `misc`).
- Titles use `--title "[<id>] <title>"` when calling `om-prepare-issue`, never `<id> — <title>`.
- Slugs carry no order. The epic checklist, the tree shown for confirmation, and
  `backlog.md` list items in the order the user confirmed.

## Backlog type

Every managed issue carries one more body line beside the upstream pair:

```text
Backlog source: <BACKLOG_SOURCE>
Backlog id: <full slug path>
Backlog type: epic | story | task
```

The id's depth does not decide the type: a two-part id is a story, or a research
task directly under an epic. Read `Backlog type:` for the type. Matching an
existing issue requires all three lines to agree (an adoption comment carries
the same three lines when the body cannot be edited).

## Allocation and uniqueness

- An epic slug is unique in the repository, across all sources, open and closed
  issues, and retired ids in `backlog.md`.
- A story or task slug is unique within its parent, including retired ids.
- When a slug is taken, choose a different word. Never append a number (`-2`).
- Exact matching still applies: `[dues]` never matches `[dues/record-payment]`,
  and a title alone never proves identity (upstream `references/identity.md`).
- On a dry run, new slugs are provisional, as upstream.

## Moving and renaming

This replaces upstream's rule that ids never change. An id may change when a
story moves to another epic or the user renames a slug. Show the move in the
step 4 tree as `old/id → new/id`, and after confirmation do it in one step:

1. **update-issue** the item: the title prefix, `Backlog id:`, and `Epic:` (or
   `Story:`) lines. Child tasks get their ids rewritten under the new parent.
2. Rewrite the checklists of both the old and the new epic.
3. **comment-issue** on the item with the marker
   ``🤖 `om-backlog` — moved {old id} → {new id}``.
4. In `backlog.md`, keep the old id as a retired alias pointing at the same
   issue number, so a later run never files the old id again.

## Dependencies

Write dependencies as issue numbers, never as ids: `Depends on: #13, #15` (or
`none`). Numbers survive moves and renames. In the step 4 tree, show not-yet-filed
dependencies by id and resolve them to numbers when filing, in dependency order.

## Special epics

- The research epic is `[discovery] …` with slug `discovery`. A legacy `E00`
  already mapped to this source is adopted into `discovery` through the move rule.
- The parked epic for Scope _Later_ items is `[later] …` with slug `later`.

## Arguments

- `--epic <slug>` selects one epic by slug (for example `--epic dues`).
- `--prefix` does not apply. Ignore it and say so in the report.

## backlog.md

Replace the upstream table with:

```markdown
| Id                  | Type  | Issue | Title | Epic | Depends on | Adopted | Retired aliases        |
| ------------------- | ----- | ----- | ----- | ---- | ---------- | ------- | ---------------------- |
| dues                | epic  | #12   | …     | —    | —          | no      | —                      |
| dues/record-payment | story | #13   | …     | #12  | —          | no      | members/record-payment |
```
