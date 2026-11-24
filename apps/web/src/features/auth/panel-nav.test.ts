import { describe, expect, it } from "vitest";
import { panelNavItems } from "./panel-nav";

describe("panelNavItems", () => {
  it("offers a Member only their own panel", () => {
    expect(panelNavItems("member")).toEqual([{ href: "/me", label: "Mój panel" }]);
  });

  it("also offers an Operator the Operator panel (AC2)", () => {
    expect(panelNavItems("operator")).toEqual([
      { href: "/me", label: "Mój panel" },
      { href: "/operator", label: "Panel zarządu" },
    ]);
  });
});
