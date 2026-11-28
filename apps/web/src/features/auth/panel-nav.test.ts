import { describe, expect, it } from "vitest";
import { panelNavItems } from "./panel-nav";

describe("panelNavItems", () => {
  it("offers a Member their own panel, history and details, in that order, and no Operator panel", () => {
    expect(panelNavItems(["member"])).toEqual([
      { href: "/me", label: "Mój panel" },
      { href: "/me/payments", label: "Historia wpłat" },
      { href: "/me/details", label: "Moje dane" },
    ]);
  });

  it("also offers an Operator who is a Member „Zaplecze” at /backoffice, last (AC2, D38)", () => {
    expect(panelNavItems(["member", "operator"])).toEqual([
      { href: "/me", label: "Mój panel" },
      { href: "/me/payments", label: "Historia wpłat" },
      { href: "/me/details", label: "Moje dane" },
      { href: "/backoffice", label: "Zaplecze" },
    ]);
  });

  it("offers an Operator who is not a Member only „Zaplecze” (D37, D41)", () => {
    expect(panelNavItems(["operator"])).toEqual([{ href: "/backoffice", label: "Zaplecze" }]);
  });
});
