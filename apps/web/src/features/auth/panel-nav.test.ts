import { describe, expect, it } from "vitest";
import { panelNavItems } from "./panel-nav";

describe("panelNavItems", () => {
  it("offers a Member their own panel and details, and no Operator panel", () => {
    expect(panelNavItems("member")).toEqual([
      { href: "/me", label: "Mój panel" },
      { href: "/me/details", label: "Moje dane" },
    ]);
  });

  it("also offers an Operator the Operator panel, last (AC2)", () => {
    expect(panelNavItems("operator")).toEqual([
      { href: "/me", label: "Mój panel" },
      { href: "/me/details", label: "Moje dane" },
      { href: "/operator", label: "Panel zarządu" },
    ]);
  });
});
