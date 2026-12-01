// Shared steps of the settle form's Member search (#87).
import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

/**
 * The search that adds a Member. Located by id because its label reads „Wyszukaj członka”
 * on an empty form and „Dodaj członka” once a Member is added. The id carries the form's
 * Transfer prefix, and a settle page left by a client navigation stays in the DOM, hidden.
 */
export function memberSearch(page: Page): Locator {
  return page.locator('[id$="-settle-member"]').filter({ visible: true });
}

/** An option of the open search list, by its exact text. */
export function memberOption(page: Page, text: string): Locator {
  return page.getByRole("option", { name: text, exact: true });
}

/** Types `text` into `search` and chooses the Member labelled `label` with the pointer. */
export async function chooseMember(
  page: Page,
  label: string,
  text = label.split(" ")[0] ?? label,
  search: Locator = memberSearch(page),
): Promise<void> {
  await search.fill(text);
  const option = memberOption(page, label);
  await expect(option).toBeVisible();
  await option.click();
}
