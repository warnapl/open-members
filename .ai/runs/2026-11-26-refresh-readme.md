# Refresh the Open Members README

## Goal

Make the GitHub landing page explain who Open Members is for, what people can try today, and what is planned for the MVP.

Source doc: .ai/specs/product-brief.md

## Scope

- Center the README title, add an emoji-led feature overview and a placeholder for application screenshots, and keep a short quick start.
- Move local development, demo sign-in, validation, and repository layout into a guide under `docs/`. Update the contributor link.
- Non-goals: application pages, feature implementation, and product or licensing decisions.

## Implementation plan

1. Move the technical reference into a linked development guide.
2. Rewrite the README and check formatting, navigation, and feature claims.

## Risks

- Readers could mistake the MVP plans for available features. Check the feature list against the current routes and the product brief.
- Moving setup details could break contributor navigation. Check relative links and preserve the former setup anchor.

## Progress

PR: #56

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Refresh the landing page

- [x] 1.1 Move technical details to a development guide — 42761f61fd379eaa487c19e4e114d97b55a31
- [x] 1.2 Refresh the README and verify the documentation — 92e777d6f15d55b1b62c3219dd231de9e5ec3366
