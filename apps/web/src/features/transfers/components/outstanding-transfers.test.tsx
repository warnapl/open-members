import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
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

  it("reports an unavailable count without displaying the zero state", async () => {
    vi.mocked(countUnsettledTransfers).mockRejectedValueOnce(new Error("database unavailable"));
    const html = renderToStaticMarkup(await OutstandingTransfers({ ctx }));
    expect(html).toContain("Nie udało się wczytać liczby nierozliczonych przelewów.");
    expect(html).not.toContain("Brak nierozliczonych przelewów");
  });
});
