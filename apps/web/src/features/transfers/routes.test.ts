import { describe, expect, it } from "vitest";
import {
  settleAfterSettledHref,
  settleHref,
  settleQueueDoneHref,
  settleQueueHref,
  SETTLE_QUEUE_PATH,
} from "./routes";

// Synthetic values only (engineering standards, principle 5).
const ID = "0195f1a0-0000-7000-8000-000000000001";
const CURSOR = `2026-11-02~1794096000123~${ID}`;

describe("the settle queue's addresses (#87)", () => {
  it("starts from the oldest without a cursor", () => {
    expect(SETTLE_QUEUE_PATH).toBe("/backoffice/transfers/settle");
    expect(settleQueueHref()).toBe("/backoffice/transfers/settle");
    expect(settleQueueHref(null, true)).toBe("/backoffice/transfers/settle?settled=1");
  });

  it("keeps the cursor readable after `after=`", () => {
    expect(settleQueueHref(CURSOR)).toBe(`/backoffice/transfers/settle?after=${CURSOR}`);
    expect(settleQueueHref(CURSOR, true)).toBe(
      `/backoffice/transfers/settle?after=${CURSOR}&settled=1`,
    );
  });

  it("ends at the completion state, with or without the settled notice", () => {
    expect(settleQueueDoneHref()).toBe("/backoffice/transfers/settle/done");
    expect(settleQueueDoneHref(true)).toBe("/backoffice/transfers/settle/done?settled=1");
  });

  it("opens a Transfer's settle screen with the settled notice", () => {
    expect(settleHref(ID)).toBe(`/backoffice/transfers/${ID}/settle`);
    expect(settleAfterSettledHref(ID)).toBe(`/backoffice/transfers/${ID}/settle?settled=1`);
  });
});
