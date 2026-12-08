# Organization name mockup for issue #125

A low-fi mockup, revision 1, for [#125](https://github.com/warnapl/open-members/issues/125) and the spec [2026-12-08-club-setup-organization-name.md](../../specs/2026-12-08-club-setup-organization-name.md). It shows the new „Ustawienia” page in „Zaplecze” and the Organization's name in the workspace brand and the tab title. The tokens, shell, icons and narrow Member header follow the accepted [#86](../application-layout/README.md) and [#101](../appearance-switch/README.md) designs, restyled minimally; only the settings page, the „Ustawienia” destination and its icon, and the name in the brand are new. The reviewed `index.html` has SHA-256 `da7179713d918ab728bca70a4dd3dc3fcae665bbf98d6e699f5bfd49e82117c4`.

Acceptance: revision 1 accepted by the product owner on 2026-12-08 („approve”), after asking for a mockup instead of waiving it.

## Open it

Open [index.html](index.html) directly in a browser. The **Makieta #125** panel at the top picks the view (Zaplecze at 1440 or 390 px, Mój panel at 360 px) and the saved name (normal, 120 characters, or containing „%s”). The form validates and "saves" like the action would: the brand and the tab title change at once.

| Spec requirement                            | What to try                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| An Operator renames the Organization        | Type a name and press „Zapisz nazwę”: the status line, the brand and the tab title show it.                   |
| Invalid name                                | Save only spaces: „Podaj nazwę organizacji.” under the field, nothing changes.                                |
| The currency and the slug are not editable  | The card shows „Waluta: PLN” as text and no slug.                                                             |
| The workspaces show the Organization's name | Switch to Mój panel: the header brand shows the name, the title reads „Mój panel · <name>”.                   |
| Long name at a narrow width                 | Pick 120 characters at 390 px and 360 px: one line with an ellipsis, controls stay on screen, no side scroll. |
| Titles keep the name literally              | Pick the „%s” name: the title reads „Ustawienia · Klub 100%s Kaczki”.                                         |
| „Ustawienia” in the navigation              | The sidebar at 1440 px and the drawer at 390 px list it after „Przelewy”.                                     |

## Design decisions

- **One card, „Organizacja”,** so #126 can add a „Stawki” card below it on the same page.
- **The hint** under the field says where the name appears, without naming an actor (D39).
- **The brand** truncates to one line in headers and clamps to two lines in the sidebar; the full name stays in the text for screen readers.
- **The „Ustawienia” icon** is a sliders glyph drawn in the existing 24 px, 1.65 stroke style (`workspace-brand.tsx`), with no icon package.

## Simulations and limits

- Saving is simulated in the page; the real form posts to `renameOrganizationAction` and redirects to `?saved=name`.
- The mockup shows the sidebar, the drawer and the Member header only; other pages are unchanged and not drawn.
- Without JavaScript the real page behaves as the other streamed forms do (see the spec, UI/UX); the mockup does not simulate that.

## Verification evidence

Playwright 1.65 (Chromium) opened the file and checked, with screenshots in [evidence](evidence):

- `settings-1440-light.png`, `settings-1440-error.png`, `settings-1440-saved.png`: the default, the empty-name error, and a save of „Klub Gumowej Kaczki Kraków”, after which the brand and the title („Ustawienia · Klub Gumowej Kaczki Kraków”) changed;
- the „%s” name gave the title „Ustawienia · Klub 100%s Kaczki”;
- `settings-1440-long.png`, `settings-390-long-drawer.png`: a 120-character name in the sidebar (two lines) and the narrow header with the drawer open;
- `member-360-long.png`: the dual-role Member header at 360 px with the 120-character name; the frame had no horizontal overflow and every header button stayed inside it;
- `member-360-dark.png`: the same header in dark mode;
- no page errors.

No screen reader pass or 200% zoom check was done; they belong to the implementation's QA.
