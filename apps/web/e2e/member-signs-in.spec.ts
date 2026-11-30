// Smoke journey: a Member signs in (sign-in spec, Q8; member card spec, PR 1); the Operator
// panel is „Zaplecze” at /backoffice, and /operator is gone (backoffice spec, D38, D45);
// `/` only redirects, and each person lands on the panel of their highest role (access
// landing spec, D40, D41); Ola, an Operator who is not a Member, uses only „Zaplecze”
// (operator-without-membership spec, D37, D44).
import type { Page } from "@playwright/test";
import { Client } from "pg";
import { e2eEnv } from "./support/env";
import { DEMO, atPath, expect, test } from "./support/fixtures";

function panelNav(page: Page) {
  return page.getByRole("navigation", { name: "Panel" });
}

test("the sign-in page shows the email and password form", async ({ page }) => {
  await page.goto("/sign-in");

  await expect(page.getByRole("heading", { level: 1, name: "Zaloguj się" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Hasło")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
});

test("/ answers an anonymous visitor with a 307 to /sign-in and no content", async ({
  request,
}) => {
  const response = await request.get("/", { maxRedirects: 0 });

  expect(response.status()).toBe(307);
  expect(new URL(response.headers().location ?? "", response.url()).pathname).toBe("/sign-in");
  expect(await response.text()).not.toMatch(/Wersja rozwojowa|W przygotowaniu|Baza danych/);
});

test("an anonymous visitor on / reaches the sign-in form", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(atPath("/sign-in"));
  await expect(page.getByRole("heading", { level: 1, name: "Zaloguj się" })).toBeVisible();
});

test("an anonymous visitor is sent to sign-in from both panels", async ({ page }) => {
  for (const path of ["/me", "/backoffice"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  }
});

test("there is no way to sign up", async ({ page }) => {
  await page.goto("/sign-in");
  const signUp = /rejestr|załóż konto|zarejestruj/i;
  await expect(page.getByRole("link", { name: signUp })).toHaveCount(0);
  await expect(page.getByRole("button", { name: signUp })).toHaveCount(0);

  const response = await page.goto("/sign-up");
  expect(response?.status()).toBe(404);
});

test("a Member signs in to their panel and cannot open the Operator panel", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ewa);

  const nav = panelNav(page);
  await expect(nav.getByRole("link", { name: "Mój panel" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Moje dane" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Zaplecze" })).toHaveCount(0);

  await page.goto("/backoffice");
  await expect(page).toHaveURL(/\/me$/);
});

test("a Member lands on /me, and / and /sign-in keep them there", async ({ page, signIn }) => {
  await signIn(DEMO.ewa);

  for (const path of ["/", "/sign-in"]) {
    await page.goto(path);
    await expect(page).toHaveURL(atPath("/me"));
  }
});

test("an Operator who is not a Member lands on „Zaplecze” and sees only „Zaplecze” and „Wyloguj”", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);

  await expect(page).toHaveTitle("Zaplecze · Open Members");
  await expect(page.getByRole("heading", { level: 1, name: "Zaplecze" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Członkowie" })).toBeVisible();

  const nav = panelNav(page);
  await expect(nav.getByRole("link")).toHaveText(["Zaplecze"]);
  await expect(nav.getByRole("button", { name: "Wyloguj" })).toBeVisible();
  for (const name of ["Mój panel", "Historia wpłat", "Moje dane"]) {
    await expect(page.getByRole("link", { name })).toHaveCount(0);
  }

  for (const path of ["/", "/sign-in"]) {
    await page.goto(path);
    await expect(page).toHaveURL(atPath("/backoffice"));
  }
});

test("an Operator who is not a Member is sent from every Member page to „Zaplecze”", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);

  for (const path of ["/me", "/me/payments", "/me/details"]) {
    await page.goto(path);
    await expect(page).toHaveURL(atPath("/backoffice"));
    await expect(page.getByRole("heading", { level: 1, name: "Zaplecze" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Karta członkowska" })).toHaveCount(0);
  }
});

test("a dual-role Operator can visit their Member panel and return to Zaplecze", async ({
  page,
  signIn,
}) => {
  const database = new Client({ connectionString: e2eEnv("databaseUrl") });
  await database.connect();
  try {
    // Give Ola the demo club's existing accountless Member #3 for this journey.
    const { rows } = await database.query<{ id: string }>(
      `UPDATE member_profiles p SET user_id = u.id
         FROM users u JOIN organization_roles r ON r.user_id = u.id
        WHERE u.email = $1 AND r.role = 'operator' AND r.organization_id = p.organization_id
          AND p.membership_number = 3 AND p.user_id IS NULL
        RETURNING p.id`,
      [DEMO.ola],
    );
    expect(rows).toHaveLength(1);
    try {
      await signIn(DEMO.ola);
      const nav = panelNav(page);
      const combined = ["Mój panel", "Historia wpłat", "Moje dane", "Zaplecze"];
      await expect(nav.getByRole("link")).toHaveText(combined);
      await nav.getByRole("link", { name: "Mój panel" }).click();
      await expect(page).toHaveURL(atPath("/me"));
      await expect(page.getByRole("region", { name: "Karta członkowska" })).toBeVisible();
      await expect(nav.getByRole("link")).toHaveText(combined);
      await nav.getByRole("link", { name: "Zaplecze" }).click();
      await expect(page).toHaveURL(atPath("/backoffice"));
    } finally {
      await database.query("UPDATE member_profiles SET user_id = NULL WHERE id = $1", [
        rows[0]!.id,
      ]);
    }
  } finally {
    await database.end();
  }
});

// The server connects as the container's superuser, which a revoked grant would not stop, so
// the journey hides the table instead: renamed, it cannot be read for one sign-in. Better
// Auth never reads member profiles, so only the landing lookup fails (access-landing spec, E2).
test("a sign-in whose landing lookup fails keeps the session, and / lands it later", async ({
  page,
}) => {
  const database = new Client({ connectionString: e2eEnv("databaseUrl") });
  await database.connect();
  try {
    await page.goto("/sign-in");
    await page.getByLabel("E-mail").fill(DEMO.ola);
    await page.getByLabel("Hasło").fill(e2eEnv("demoPassword"));

    await database.query("ALTER TABLE member_profiles RENAME TO member_profiles_hidden");
    try {
      await page.getByRole("button", { name: "Zaloguj się" }).click();
      await expect(page.getByText("Logowanie jest chwilowo niedostępne.")).toBeVisible();
      await expect(page).toHaveURL(atPath("/sign-in"));
    } finally {
      await database.query("ALTER TABLE member_profiles_hidden RENAME TO member_profiles");
    }
    const cookies = await page.context().cookies();
    expect(cookies.map((cookie) => cookie.name)).toContain("better-auth.session_token");

    // The same browser session, with no new sign-in.
    await page.goto("/");
    await expect(page).toHaveURL(atPath("/backoffice"));
  } finally {
    await database.end();
  }
});

test("an anonymous visitor gets the not-found page on /operator, with no redirect", async ({
  page,
}) => {
  const response = await page.goto("/operator");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveURL(/\/operator$/);
});

test("an Operator gets the not-found page on an old /operator URL, with no redirect", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);

  const response = await page.goto("/operator/transfers?page=2");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveURL(/\/operator\/transfers\?page=2$/);
});

test("signing out ends the session", async ({ page, signIn }) => {
  await signIn(DEMO.ewa);

  await panelNav(page).getByRole("button", { name: "Wyloguj" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  await page.goto("/me");
  await expect(page).toHaveURL(/\/sign-in$/);
});
