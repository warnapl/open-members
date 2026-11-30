import { describe, expect, it } from "vitest";
import { buttonVariants } from "./button";

describe("buttonVariants", () => {
  it("gives a link styled as an outline button a visible border, not the transparent base", () => {
    const classes = buttonVariants({ variant: "outline" }).split(" ");

    expect(classes).toContain("border-input");
    expect(classes).not.toContain("border-transparent");
  });
});
