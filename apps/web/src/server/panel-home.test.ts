import { describe, expect, it } from "vitest";
import { panelHome } from "./panel-home";

describe("panelHome", () => {
  it("lands an Operator on „Zaplecze” at /backoffice (D41)", () => {
    expect(panelHome("operator")).toBe("/backoffice");
  });

  it("lands a Member who is not an Operator on their own panel at /me (D41)", () => {
    expect(panelHome("member")).toBe("/me");
  });
});
