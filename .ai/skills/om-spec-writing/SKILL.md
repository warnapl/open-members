---
name: om-spec-writing
description: Repo-local extension of om-spec-writing for open-members. Adds the `Issues:` header line every spec carries and the `spec-in-progress` issue label while a spec is being written. Everything not covered here follows the installed om-spec-writing skill.
---

# om-spec-writing: open-members extension

This file extends `.agents/skills/om-spec-writing/SKILL.md`. Where they conflict, this file wins. It adds one header line and one issue label. It keeps the skeleton-first flow, the Open Questions gate and every other rule of the installed skill.

**Changes upstream:** step 2 (Initialize) and step 9 (Output) in `SKILL.md`, the header of §Output formats › 1. New specification, and the "uses no tracker operations" note in step 0. Check these when an upgrade changes them.

## Why

`spec-in-progress` and `spec-approved` let anyone filter the tracker by spec state (SDLC.md, Label state machine). This skill applies `spec-in-progress`. The `Spec labels` workflow (`.github/workflows/spec-labels.yml`) reads the `Issues:` line on `develop` and owns `spec-approved`.

## The `Issues:` header line

Every spec written for tracked issues carries one line in its header, the part before the first `## ` heading, directly below `Status:`:

```markdown
Status: **Approved, 2026-12-08.** The owner answered Q1–Q3 and approved the spec in chat.

Issues: #127, #135
```

- List the story the spec is for and the tasks it covers, in that order. Never list the epic: it is covered by several specs.
- Write `#N` items separated by commas and nothing else on the line. Links and prose go on the other header lines.
- Start `Status:` with the word `Approved` only once the product owner has approved the spec. Any other first word, such as `Proposed`, means not approved, and the workflow labels nothing.
- A spec written from a brief with no issue has no `Issues:` line. Say in the step 9 report that its issues, if any are filed later, are labelled by hand.

`npm run test:scripts` reads every spec header and fails on an `Issues:` line it cannot read.

## The `spec-in-progress` label

1. **Apply it when writing starts.** In step 2, as soon as the issues are known, load the tracker descriptor (`.ai/trackers/github.md`) and, for each issue on the `Issues:` line, run `apply_issue_label "spec-in-progress" <issue>` and post one **comment-issue**: ``🤖 `om-spec-writing`: `spec-in-progress`. Writing the spec `<spec path>`.`` Skip an issue that already carries the label, for example when `om-auto-write-spec` applied it. When a task is added to the `Issues:` line later, label it then.
2. **Leave it while the spec is in review and at merge.** Never remove it when the spec PR opens. The workflow swaps it for `spec-approved` once the approved spec is on `develop`, and clears it when a spec PR closes without merging.
3. **Remove it when the user drops the spec** in an interactive session: `remove_issue_label "spec-in-progress" <issue>` for each listed issue, with a comment saying the spec was set aside.
4. **Never apply or remove `spec-approved`.** The workflow owns it. A label left behind by a session that ended without cleaning up is fixed by hand.

With `labels.enabled: false` in `.ai/agentic.config.json`, skip both label steps and keep the `Issues:` line.
