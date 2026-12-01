// Suggested Members (#87 spec, Phase 3): an ambiguous title resolved through a candidate's
// „Dodaj”, and a filled-in suggestion saved with JavaScript off. The demo scene in one click
// is member-sees-history.spec.ts. Each journey removes what it added, so the journeys after it
// on the same database see the seeded club.
import type { Page } from "@playwright/test";
import { Client } from "pg";
import { e2eEnv } from "./support/env";
import { DEMO, expect, test } from "./support/fixtures";

/** Runs `work` with a connection to the E2E database. */
async function withDatabase<T>(work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: e2eEnv("databaseUrl") });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Removes the Transfers from `sender` and their Allocations. */
async function removeTransfersFrom(sender: string): Promise<void> {
  await withDatabase(async (client) => {
    const ids = "SELECT id FROM transfers WHERE sender = $1";
    await client.query(`DELETE FROM allocations WHERE transfer_id IN (${ids})`, [sender]);
    await client.query("DELETE FROM transfers WHERE sender = $1", [sender]);
  });
}

/** Adds a 120 zł Transfer through the add form and returns its id from the landing URL. */
async function addTransfer(
  page: Page,
  transfer: { date: string; sender: string; title: string },
  button: "Zapisz i rozlicz" | "Zapisz przelew",
): Promise<string> {
  // The form's fields are controlled: wait for the page's scripts before filling it.
  await page.goto("/backoffice/transfers/new", { waitUntil: "networkidle" });
  const date = page.getByLabel("Data przelewu");
  await date.fill(transfer.date);
  await page.getByLabel("Kwota").fill("120");
  await page.getByLabel("Nadawca").fill(transfer.sender);
  await page.getByLabel("Tytuł").fill(transfer.title);
  await expect(date).toHaveValue(transfer.date);
  await page.getByRole("button", { name: button }).click();
  if (button === "Zapisz i rozlicz") {
    await expect(page).toHaveURL(/\/settle\?from=new$/);
    return new URL(page.url()).pathname.split("/").at(-2) ?? "";
  }
  await expect(page).toHaveURL(/\/backoffice\/transfers\?saved=/);
  return new URL(page.url()).searchParams.get("saved") ?? "";
}

const form = (page: Page) => page.locator("main form").filter({ visible: true });

test("an ambiguous title lists both Wiśniewskis, and „Dodaj” adds the one Ola chooses", async ({
  page,
  signIn,
}) => {
  const sender = "BEATA ZIĘBA";
  const kamil = "Wiśniewski Kamil (#0065)";
  const kuba = "Wiśniewski Kuba (#0002)";
  // A second K. Wiśniewski, as in the design's edge data set.
  await withDatabase((client) =>
    client.query(
      `INSERT INTO member_profiles
         (id, organization_id, membership_number, first_name, last_name, dues_start_date, updated_at)
       SELECT gen_random_uuid(), organization_id, 65, 'Kamil', 'Wiśniewski', '2026-01-01', now()
       FROM member_profiles WHERE membership_number = 2`,
    ),
  );
  try {
    await signIn(DEMO.ola);
    await addTransfer(
      page,
      { date: "2026-06-12", sender, title: "Składka K. Wiśniewski" },
      "Zapisz i rozlicz",
    );
    await page.waitForLoadState("networkidle");

    // Nothing is filled in; both are candidates with the reason in words.
    await expect(
      page.getByText("Kilku członków pasuje do tego samego nazwiska. Wybierz właściwego."),
    ).toBeVisible();
    await expect(form(page).locator("fieldset")).toHaveCount(0);
    for (const label of [kamil, kuba]) {
      const candidate = form(page).getByRole("listitem").filter({ hasText: label });
      await expect(candidate).toContainText("pasuje kilku członków");
    }

    await form(page)
      .getByRole("listitem")
      .filter({ hasText: kamil })
      .getByRole("button", { name: /^Dodaj/ })
      .click();
    const row = page.getByRole("group", { name: `${kamil}, wiersz 1` });
    await expect(row.getByLabel("Rok")).toHaveValue("2026");
    await expect(row.getByLabel("Kwota")).toHaveValue("120,00");
    await expect(form(page).getByRole("listitem").filter({ hasText: kamil })).toContainText(
      "Dodany",
    );
    await expect(page.getByText("Przypisano: 120,00 zł z 120,00 zł.")).toBeVisible();

    await page.getByRole("button", { name: "Zapisz i zamknij" }).click();
    await expect(page).toHaveURL(/\/backoffice\/transfers\?settled=/);
    await expect(page.getByText("Przelew został rozliczony.")).toBeVisible();
  } finally {
    await removeTransfersFrom(sender);
    await withDatabase((client) =>
      client.query("DELETE FROM member_profiles WHERE membership_number = 65"),
    );
  }
});

test("a filled-in suggestion saves with JavaScript off", async ({ page, signIn, browser }) => {
  const sender = "ŁUKASZ MICHALSKI";
  try {
    await signIn(DEMO.ola);
    const transferId = await addTransfer(
      page,
      { date: "2026-06-13", sender, title: "Składka Ł. Michalski" },
      "Zapisz przelew",
    );

    const context = await browser.newContext({
      javaScriptEnabled: false,
      baseURL: e2eEnv("baseUrl"),
      storageState: await page.context().storageState(),
    });
    try {
      const noScript = await context.newPage();
      await noScript.goto(`/backoffice/transfers/${transferId}/settle`);
      // Cache Components stream the page into a hidden region that a script reveals, so with
      // scripts off the form is in the document but not shown. What matters here: the server
      // rendered the filled-in rows into the form, and a native submit saves them.
      const settleForm = noScript.locator('form:has(input[name="allocations"])');
      await expect(settleForm).toContainText(
        "Uzupełniono na podstawie tytułu i nadawcy. Sprawdź i zapisz.",
      );
      await expect(settleForm.locator("legend")).toHaveText(["Michalski Łukasz (#0018)"]);
      await expect(settleForm.locator('input[name="allocations"]')).toHaveValue(
        /^\[\{"memberId":"[0-9a-f-]+","duesYear":\d{4},"amount":"120,00"\}\]$/,
      );

      await settleForm.locator("button", { hasText: "Zapisz i zamknij" }).dispatchEvent("click");
      await expect(noScript).toHaveURL(`/backoffice/transfers?settled=${transferId}`);
      const saved = await withDatabase((client) =>
        client.query("SELECT amount_minor FROM allocations WHERE transfer_id = $1", [transferId]),
      );
      expect(saved.rows).toEqual([{ amount_minor: "12000" }]);
    } finally {
      await context.close();
    }
  } finally {
    await removeTransfersFrom(sender);
  }
});
