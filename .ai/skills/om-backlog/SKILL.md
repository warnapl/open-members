---
name: om-backlog
description: Repo-local extension of om-backlog for open-members. Replaces numeric E01-S02-T01 ids with readable slug paths in bracketed titles, and links the tree with GitHub sub-issues and blocked-by dependencies instead of epic checklists and Epic/Story/Depends on body lines. Everything not covered here follows the installed om-backlog skill.
---

# om-backlog: open-members extension

This file extends `.agents/skills/om-backlog/SKILL.md`. Where they conflict, this file wins. It changes how ids look and how they are allocated, matched, and moved, and how the tree is linked in GitHub. It keeps the readiness check, the dedupe pass, the confirmation stop, and every other safety rule from the installed skill.

**Replaces upstream:** `references/backlog-tree.md` §Ids and the `E{nn}` names in §From a product brief and §The research variant, and the `Depends on: E01-S01` line in §Order, dependencies, labels; `references/identity.md` §Allocate only genuinely new ids; in `references/filing.md`, the `--title "<id> — <title>"` format, the `## 📋 Stories` block in §Epic, the `Epic:` / `Story:` / `Depends on:` lines in §Story and §Task, §Epic checklist, and the parent line and checklist entry in §Adopted issues; the checklist wording in `references/rules.md` (Claim role); in `SKILL.md`, the `--prefix` and `--epic` arguments, the epic checklist in step 5 and the Rules, and the Rules line that an epic is "an issue with a checklist, not a tracker-specific object". Check these sections when an upgrade changes them.

## Ids

An id is a slug path with one, two, or three parts:

| Item          | Id                                   | Title                                                         |
| ------------- | ------------------------------------ | ------------------------------------------------------------- |
| Epic          | `dues`                               | `[dues] Members' dues are tracked and settled`                |
| Story         | `dues/record-payment`                | `[dues/record-payment] Treasurer records a member's payment`  |
| Story task    | `dues/record-payment/migrate-ledger` | `[dues/record-payment/migrate-ledger] Ledger table migration` |
| Research task | `discovery/interview-treasurers`     | `[discovery/interview-treasurers] Interview three treasurers` |

- Each part is kebab-case, one to three words, matching `^[a-z0-9]+(-[a-z0-9]+)*$`. Choose words that name the outcome, not its position (no `part-2`, `first`, `misc`).
- Titles use `--title "[<id>] <title>"` when calling `om-prepare-issue`, never `<id> — <title>`.
- Slugs carry no order. The sub-issues under each parent, the tree shown for confirmation, and `backlog.md` list items in the order the user confirmed.

## Backlog type

Every managed issue carries one more body line beside the upstream pair:

```text
Backlog source: <BACKLOG_SOURCE>
Backlog id: <full slug path>
Backlog type: epic | story | task
```

The id's depth does not decide the type: a two-part id is a story, or a research task directly under an epic. Read `Backlog type:` for the type. Matching an existing issue requires all three lines to agree (an adoption comment carries the same three lines when the body cannot be edited).

## Allocation and uniqueness

- An epic slug is unique in the repository, across all sources, open and closed issues, and retired ids in `backlog.md`.
- A story or task slug is unique within its parent, including retired ids.
- When a slug is taken, choose a different word. Never append a number (`-2`).
- Exact matching still applies: `[dues]` never matches `[dues/record-payment]`, and a title alone never proves identity (upstream `references/identity.md`).
- On a dry run, new slugs are provisional, as upstream.

## Moving and renaming

This replaces upstream's rule that ids never change. An id may change when a story moves to another epic or the user renames a slug. Show the move in the step 4 tree as `old/id → new/id`, and after confirmation do it in one step:

1. **update-issue** the item: the title prefix and `Backlog id:`. Child tasks get their ids rewritten under the new parent.
2. For a move, **add-sub-issue** under the new parent with `replace_parent`, which detaches it from the old one, then **reorder-sub-issue** to its confirmed place. A rename alone changes no link.
3. **comment-issue** on the item with the marker ``🤖 `om-backlog` — moved {old id} → {new id}``.
4. In `backlog.md`, keep the old id as a retired alias pointing at the same issue number, so a later run never files the old id again.

Blocked-by links point at issues, not ids, so moves and renames never touch them.

## Tree links in GitHub

The tree lives in GitHub's issue relationships, not in issue bodies. The operations are in `.ai/trackers/github.md` §Issue relationships: **get-issue-relations**, **add-sub-issue**, **remove-sub-issue**, **reorder-sub-issue**, **add-blocked-by**, **remove-blocked-by**.

- **Parent.** A story is a sub-issue of its epic. A story task is a sub-issue of its story. A research task is a sub-issue of the `discovery` epic. Bodies carry no `Epic:` or `Story:` line, and an epic carries no `## 📋 Stories` checklist: GitHub lists the children and their progress on the parent.
- **Order.** Sub-issues follow the order the user confirmed in step 4. New children are added in that order; an existing child that is out of place is moved with **reorder-sub-issue**.
- **Dependencies.** "A must be done before B" is B blocked by A: **add-blocked-by** on B with A as the blocker. Bodies carry no `Depends on:` line. A blocker may sit in another epic, belong to another source, or be closed already. Only order dependencies become links; "related to" stays prose in the body.
- **The `blocked` label is not a dependency.** People set and clear it (`SDLC.md`, Label state machine). This skill never applies it.

### Step 4: show the links

Each tree line names its blockers as `blocked by: #n` (filed) or `blocked by: <slug>` (not yet filed; resolved to a number when filing, which is why items are filed in dependency order). The tree also lists, per item, any link GitHub already has that the confirmed tree would not: another parent, or a blocked-by link nobody asked for. Those are proposals. A link is changed or removed only with the user's yes, and links people added by hand are kept by default.

### Step 5: write the links

Order: create epics, stories, then tasks, as upstream. Then, per item: the parent link, its blocked-by links, and the sub-issue order. Before every write, **get-issue-relations** on the item and write only what is missing. Never pass `replace_parent` except for a confirmed move. A re-run on an unchanged tree writes nothing. An adopted issue gets the same links as a filed one, and its body gains only the `Backlog` lines. With `--epic` or a partial run, only the selected items' links are written.

A claimed issue (upstream's three-signal check) may be linked as a sub-issue or as a blocker, since neither edits its title or body. No new blocked-by link is added to the claimed issue itself while its work is in flight: the report names the missing link instead.

### Issues filed before this change

Older issues carry `Epic: #n`, `Story: #n`, and `Depends on: …` lines, and older epics carry the checklist between `<!-- om-backlog: checklist, rewritten on every run -->` and `<!-- om-backlog: checklist end -->` under `## 📋 Stories`. A filing run converts the issues of its tree as part of the confirmed change:

1. Show the conversion in the step 4 tree, for example `#121: checklist → 4 sub-issues` and `#129: Depends on #125 → blocked by #125`.
2. After the yes, write the links, then read them back with **get-issue-relations**.
3. Only when every link is in place, **update-issue** to remove the `## 📋 Stories` heading with its marked block and the `Epic:` / `Story:` / `Depends on:` lines. Text a person wrote outside the markers stays. A checklist entry that is not an issue, such as `- (parked epic: no stories)`, goes with the block.

Checklist ticks carry no meaning once sub-issues exist: GitHub shows completion from the children's state. A claimed issue keeps its legacy lines until its claim ends; its links follow the claim rule above.

## Special epics

- The research epic is `[discovery] …` with slug `discovery`. A legacy `E00` already mapped to this source is adopted into `discovery` through the move rule.
- The parked epic for Scope _Later_ items is `[later] …` with slug `later`.

## Arguments

- `--epic <slug>` selects one epic by slug (for example `--epic dues`).
- `--prefix` does not apply. Ignore it and say so in the report.

## backlog.md

Replace the upstream table with the one below. The Epic and Blocked by columns copy the GitHub links (parent, and blocked-by issues), which stay the authority.

```markdown
| Id                  | Type  | Issue | Title | Epic | Blocked by | Adopted | Retired aliases        |
| ------------------- | ----- | ----- | ----- | ---- | ---------- | ------- | ---------------------- |
| dues                | epic  | #12   | …     | —    | —          | no      | —                      |
| dues/record-payment | story | #13   | …     | #12  | —          | no      | members/record-payment |
```
