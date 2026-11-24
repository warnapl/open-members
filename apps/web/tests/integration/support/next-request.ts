// A stand-in for the Next.js request scope, so integration tests can call guards and
// Server Actions directly. Registered as a setup file: it mocks `next/headers` for every
// integration test file. Tests drive it through `testRequest`.
import { vi } from "vitest";

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  headers: new Map<string, string>(),
}));

function requestHeaders(): Headers {
  const result = new Headers([...state.headers]);
  if (state.cookies.size > 0) {
    result.set("cookie", [...state.cookies].map(([name, value]) => `${name}=${value}`).join("; "));
  }
  return result;
}

vi.mock("next/headers", () => ({
  headers: async () => requestHeaders(),
  cookies: async () => ({
    get: (name: string) =>
      state.cookies.has(name) ? { name, value: state.cookies.get(name) ?? "" } : undefined,
    getAll: () => [...state.cookies].map(([name, value]) => ({ name, value })),
    has: (name: string) => state.cookies.has(name),
    set: (name: string, value: string, options?: { maxAge?: number; expires?: Date }) => {
      const expired =
        options?.maxAge === 0 || (options?.expires !== undefined && options.expires <= new Date());
      if (expired || value === "") state.cookies.delete(name);
      else state.cookies.set(name, value);
    },
    delete: (name: string) => state.cookies.delete(name),
  }),
}));

export const testRequest = {
  /** Starts a new visitor: no cookies, no headers. */
  reset(): void {
    state.cookies.clear();
    state.headers.clear();
  },
  setHeader(name: string, value: string): void {
    state.headers.set(name.toLowerCase(), value);
  },
  /** Stores the cookies from `Set-Cookie` headers, as a browser would. */
  storeSetCookies(response: Response): void {
    for (const header of response.headers.getSetCookie()) {
      const [pair = ""] = header.split(";");
      const separator = pair.indexOf("=");
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1).trim();
      if (/max-age=0/i.test(header) || value === "") state.cookies.delete(name);
      else state.cookies.set(name, value);
    }
  },
  cookieNames(): string[] {
    return [...state.cookies.keys()];
  },
  cookieHeader(): string | null {
    return requestHeaders().get("cookie");
  },
  setCookieHeader(cookie: string | null): void {
    state.cookies.clear();
    for (const part of cookie?.split("; ") ?? []) {
      const separator = part.indexOf("=");
      state.cookies.set(part.slice(0, separator), part.slice(separator + 1));
    }
  },
};

/** The URL a guard or action redirected to, or a failure when it did not redirect. */
export async function redirectTarget(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    const digest = (error as { digest?: unknown }).digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT;")) {
      return digest.split(";").slice(2, -2).join(";");
    }
    throw error;
  }
  throw new Error("Expected a redirect, but the call returned normally.");
}
