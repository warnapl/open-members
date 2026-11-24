import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import SignInPage from "./page";

// The page's server-side pieces are covered by integration tests; here only its markup.
vi.mock("@/server/guards", () => ({ redirectIfSignedIn: vi.fn() }));
vi.mock("@/features/auth/actions", () => ({ signInAction: vi.fn() }));

// Server rendering is what a visitor without JavaScript receives.
const html = renderToStaticMarkup(<SignInPage />);

describe("/sign-in", () => {
  it("offers labelled email and password fields and the sign-in button", () => {
    expect(html).toContain(">Zaloguj się</h1>");
    expect(html).toMatch(/<label[^>]*for="email"[^>]*>E-mail<\/label>/);
    expect(html).toMatch(/<input[^>]*id="email"[^>]*type="email"/);
    expect(html).toMatch(/<label[^>]*for="password"[^>]*>Hasło<\/label>/);
    expect(html).toMatch(/<input[^>]*id="password"[^>]*type="password"/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Zaloguj się<\/button>/);
  });

  it("keeps an empty live region for form errors", () => {
    expect(html).toContain('<div aria-live="polite" aria-atomic="true" data-slot="form-error"');
  });

  it("offers no sign-up control or other way in (AC5)", () => {
    expect(html.match(/<form/g)).toHaveLength(1);
    expect(html).not.toContain("<a ");
    expect(html.match(/<button/g)).toHaveLength(1);
    const fieldNames = [...html.matchAll(/<input[^>]*name="([^"]+)"/g)].map((match) => match[1]);
    expect(fieldNames.filter((name) => !name?.startsWith("$ACTION"))).toEqual([
      "email",
      "password",
    ]);
    expect(html).not.toMatch(/rejestr|załóż konto|utwórz konto|zapomnia|nie pamiętasz/i);
  });
});
