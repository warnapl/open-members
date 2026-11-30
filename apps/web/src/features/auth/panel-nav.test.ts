import { describe, expect, it } from "vitest";
import { panelNavItems } from "./panel-nav";

describe("workspace navigation", () => {
  it("keeps Member and Operator primary destinations separate", () => {
    const roles = ["member", "operator"] as const;
    const member = panelNavItems("member", roles);
    const operator = panelNavItems("operator", roles);
    expect(member.items.map((item) => item.href)).toEqual(["/me", "/me/payments", "/me/details"]);
    expect(operator.items.map((item) => item.href)).toEqual([
      "/backoffice",
      "/backoffice/members",
      "/backoffice/transfers",
    ]);
    expect(member.switchTo).toEqual(operator.items[0]);
    expect(operator.switchTo).toEqual(member.items[0]);
  });

  it("omits the switch for single-role callers and offers no unauthorized destinations", () => {
    expect(panelNavItems("member", ["member"]).switchTo).toBeNull();
    expect(panelNavItems("operator", ["operator"]).switchTo).toBeNull();
    expect(panelNavItems("member", ["operator"])).toEqual({ items: [], switchTo: null });
    expect(panelNavItems("operator", ["member"])).toEqual({ items: [], switchTo: null });
  });
});
