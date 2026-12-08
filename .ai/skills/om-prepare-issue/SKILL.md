---
name: om-prepare-issue
description: Repo-local extension of om-prepare-issue for open-members. Adds --parent and --blocked-by, which link the new issue to its epic or story and to the issues it waits for with GitHub sub-issue and blocked-by relationships, instead of Epic/Parent/Depends on lines in the body. Everything not covered here follows the installed om-prepare-issue skill.
---

# om-prepare-issue: open-members extension

This file extends `.agents/skills/om-prepare-issue/SKILL.md`. Where they conflict, this file wins. It adds two arguments and one step after the issue is created. It keeps dedupe, the Definition of Ready, labels, the report's chaining lines, and every safety rule from the installed skill.

**Replaces upstream:** nothing. It adds to §Arguments and to step 5 (after **create-issue**). Check this file when an upgrade changes them.

## Arguments

- `--parent <n>` (optional): file the new issue as a sub-issue of `#n`, an epic or a story.
- `--blocked-by <n>[,<n>…]` (optional): the new issue cannot start until these issues are done.

A brief that says the same in words means the same: "part of #121" or "under the members-register epic" is `--parent`; "after #127", "needs #125 first", or "blocked by #131" is `--blocked-by`. An issue that is only related ("see #98", "similar to #64") is neither: it stays a plain `#n` mention in the body.

## Linking after creation

Run this right after **create-issue** in step 5, with the tracker operations in `.ai/trackers/github.md` §Issue relationships.

1. Read each named issue with **get-issue**. One that does not exist, or a parent that is closed, is not linked: the report names it.
2. **add-sub-issue** under the parent, and **add-blocked-by** on the new issue once per blocker. A blocker may already be closed.
3. When step 1 reuses an issue with the exact same title (`--skip-dedupe`), read its links with **get-issue-relations** first and add only what is missing. Never move an issue that already has another parent: report it instead.
4. A failed link does not undo the issue. The report names the link that is missing.

The body carries no `Epic:`, `Parent:`, `Story:`, or `Depends on:` line for these links: GitHub shows them in the sidebar, and the parent shows the child's progress. When a duplicate stops the run and no issue is created, no link is written: the report names the parent and blockers the user asked for, so they can be added to the existing issue.

`om-backlog` does not pass these arguments. It writes the tree's links itself once the tree is confirmed (its repo-local extension, §Tree links in GitHub).

## Report

Name the links in the report's prose (`sub-issue of #121, blocked by #127`) and any that were not written. The chaining lines stay exactly as upstream: no new marker lines.
