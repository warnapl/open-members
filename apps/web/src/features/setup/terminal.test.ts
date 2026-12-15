import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { PromptAbortedError, TerminalInput } from "./terminal";

function terminal() {
  const stdin = Object.assign(new PassThrough(), { isTTY: true, setRawMode: vi.fn() });
  const out: string[] = [];
  const input = new TerminalInput(stdin, { write: (text: string) => out.push(text) });
  return { stdin, input, output: () => out.join("") };
}

describe("TerminalInput.hidden", () => {
  it("echoes nothing and handles backspace", async () => {
    const t = terminal();
    t.stdin.write("Kaczkx\u007fa\r");

    await expect(t.input.hidden("Password: ")).resolves.toBe("Kaczka");

    expect(t.output()).toBe("Password: \n");
    expect(t.stdin.setRawMode.mock.calls).toEqual([[true], [false]]);
  });

  it("ignores arrow keys and other escape sequences", async () => {
    const t = terminal();
    t.stdin.write("Ka\u001b[Dcz\u001bOAka\u001b[3~\r");

    await expect(t.input.hidden("Password: ")).resolves.toBe("Kaczka");
  });

  it("joins a character split across two chunks of bytes", async () => {
    const t = terminal();
    const bytes = Buffer.from("Ząb\r", "utf8");
    t.stdin.write(bytes.subarray(0, 2));
    t.stdin.write(bytes.subarray(2));

    await expect(t.input.hidden("Password: ")).resolves.toBe("Ząb");
  });

  it("reads a pasted \\r\\n as one Enter", async () => {
    const t = terminal();
    t.stdin.write("Kaczka\r\nNext\n");

    await expect(t.input.hidden("Password: ")).resolves.toBe("Kaczka");
    await expect(t.input.question("Next: ")).resolves.toBe("Next");
  });

  it.each(["\u0003", "\u0004"])("restores raw mode and aborts on %j", async (key) => {
    const t = terminal();
    t.stdin.write(`Kacz${key}`);

    await expect(t.input.hidden("Password: ")).rejects.toBeInstanceOf(PromptAbortedError);
    expect(t.stdin.setRawMode.mock.calls).toEqual([[true], [false]]);
    expect(t.output()).not.toContain("Kacz");
  });

  it("aborts when stdin ends before Enter", async () => {
    const t = terminal();
    t.stdin.end("Kacz");

    await expect(t.input.hidden("Password: ")).rejects.toBeInstanceOf(PromptAbortedError);
    expect(t.stdin.setRawMode).toHaveBeenLastCalledWith(false);
  });
});

describe("TerminalInput.question and readAll", () => {
  it("reads lines one by one, with or without \\r", async () => {
    const t = terminal();
    t.stdin.write("Klub Testowy\r\nPLN\n");

    await expect(t.input.question("Name: ")).resolves.toBe("Klub Testowy");
    await expect(t.input.question("Currency: ")).resolves.toBe("PLN");
    expect(t.stdin.setRawMode).not.toHaveBeenCalled();
  });

  it("aborts when stdin ends before Enter, dropping what was typed", async () => {
    const t = terminal();
    t.stdin.end("y");

    await expect(t.input.question("Create? [y/N] ")).rejects.toBeInstanceOf(PromptAbortedError);
  });

  it("reads the lines before the end, then aborts", async () => {
    const t = terminal();
    t.stdin.end("PLN\n");

    await expect(t.input.question("Currency: ")).resolves.toBe("PLN");
    await expect(t.input.question("Rate: ")).rejects.toBeInstanceOf(PromptAbortedError);
  });

  it("aborts a pending read on interrupt, and every read after it", async () => {
    const t = terminal();
    const pending = t.input.question("Name: ");
    t.input.interrupt();

    await expect(pending).rejects.toBeInstanceOf(PromptAbortedError);
    t.stdin.write("Klub\n");
    await expect(t.input.question("Name: ")).rejects.toBeInstanceOf(PromptAbortedError);
    await expect(t.input.hidden("Password: ")).rejects.toBeInstanceOf(PromptAbortedError);
    expect(t.stdin.setRawMode).toHaveBeenLastCalledWith(false);
  });

  it("reads all of stdin as it is", async () => {
    const t = terminal();
    t.stdin.end("Kaczka\n\n");

    await expect(t.input.readAll()).resolves.toBe("Kaczka\n\n");
  });

  it("does not touch stdin until the first read, and stops on close", async () => {
    const t = terminal();
    const resume = vi.spyOn(t.stdin, "resume");
    const pause = vi.spyOn(t.stdin, "pause");
    t.input.close();
    expect(resume).not.toHaveBeenCalled();
    expect(pause).not.toHaveBeenCalled();

    t.stdin.write("PLN\n");
    await t.input.question("Currency: ");
    t.input.close();

    expect(pause).toHaveBeenCalled();
    expect(t.stdin.listenerCount("data")).toBe(0);
  });
});
