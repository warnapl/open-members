import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OrgContext } from "@/server/org-context";
import { countUnsettledTransfers } from "../queries";
import { OutstandingTransfers } from "./outstanding-transfers";

vi.mock("../queries", () => ({ countUnsettledTransfers: vi.fn() }));
const ctx: OrgContext = {
  organizationId: "club",
  userId: "operator",
  memberId: null,
  roles: ["operator"],
};

describe("OutstandingTransfers", () => {
  it.each([
    [3, ">3</strong>"],
    [0, "Brak nierozliczonych przelewów"],
  ] as const)("shows the scoped count %i and links to the register", async (count, expected) => {
    vi.mocked(countUnsettledTransfers).mockResolvedValueOnce(count);
    const html = renderToStaticMarkup(await OutstandingTransfers({ ctx }));
    expect(countUnsettledTransfers).toHaveBeenCalledWith(ctx);
    expect(html).toContain(expected);
    expect(html).toContain('href="/backoffice/transfers"');
  });

  it("offers „Rozliczaj po kolei” only while Transfers wait (#87)", async () => {
    vi.mocked(countUnsettledTransfers).mockResolvedValueOnce(3);
    const waiting = renderToStaticMarkup(await OutstandingTransfers({ ctx }));
    vi.mocked(countUnsettledTransfers).mockResolvedValueOnce(0);
    const none = renderToStaticMarkup(await OutstandingTransfers({ ctx }));

    expect(waiting).toMatch(
      /<a[^>]*href="\/backoffice\/transfers\/settle"[^>]*>Rozliczaj po kolei<\/a>/,
    );
    expect(waiting.indexOf("Rozliczaj po kolei")).toBeLessThan(
      waiting.indexOf("Przejdź do przelewów"),
    );
    expect(none).not.toContain("Rozliczaj po kolei");
  });

  afterEach(() => vi.restoreAllMocks());

  it("reports an unavailable count without displaying the zero state, and logs only a label", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(countUnsettledTransfers).mockRejectedValueOnce(new Error("secret db detail"));
    const html = renderToStaticMarkup(await OutstandingTransfers({ ctx }));
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret db detail");
    expect(html).toContain('role="alert"');
    expect(html).toContain("Nie udało się wczytać liczby nierozliczonych przelewów.");
    expect(html).not.toContain("Brak nierozliczonych przelewów");
  });
});
