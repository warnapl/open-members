---
name: om-auto-write-spec
description: Repo-local extension of om-auto-write-spec for open-members. Applies the `spec-in-progress` issue label when an issue-driven run claims its issue, and keeps it after the run. Everything not covered here follows the installed om-auto-write-spec skill.
---

# om-auto-write-spec: open-members extension

This file extends `.agents/skills/om-auto-write-spec/SKILL.md`. Where they conflict, this file wins. It adds one issue label. It keeps the claim protocol, the worktree, the PR and label rules, and every safety rule of the installed skill.

**Changes upstream:** step 1 (Claim) and step 8 (Release, clean up, report) in `SKILL.md`. Check these when an upgrade changes them.

The spec this skill writes follows `.ai/skills/om-spec-writing/SKILL.md`: it carries the `Issues:` header line, which lists `{issueId}` first.

## The `spec-in-progress` label

1. **Step 1, issue-driven runs:** once the claim holds, run `apply_issue_label "spec-in-progress" {issueId}` and post one **comment-issue**: ``🤖 `om-auto-write-spec`: `spec-in-progress`. Writing the spec for this issue.`` Skip it when the issue already carries the label. Brief-driven runs apply no label.
2. **Tasks:** when `om-spec-writing` lists task issues on the `Issues:` line, it labels them as its extension says.
3. **Step 8:** releasing the claim removes `in-progress` as upstream says and keeps `spec-in-progress`. The two differ: `in-progress` means an agent is working on the issue right now; `spec-in-progress` means a spec for it is under way until the spec merges or its PR closes.
4. **A run that stops before a PR exists** (`Status: blocked`) keeps the label and says so in the report. A human removes it if the spec is dropped.
5. **Never apply or remove `spec-approved`.** The `Spec labels` workflow (`.github/workflows/spec-labels.yml`) owns it, and it also clears `spec-in-progress` when the spec merges approved or its PR closes without merging.

With `labels.enabled: false` in `.ai/agentic.config.json`, skip the label steps.
