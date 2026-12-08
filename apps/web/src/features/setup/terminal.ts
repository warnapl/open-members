// Reading answers from a terminal or a pipe without a dependency (club-setup first-install
// spec, Hidden prompt). `npm run reset-password` (#124) reuses it. The hidden prompt reads in
// raw mode and echoes nothing, not even asterisks; Ctrl+C and Ctrl+D restore the terminal and
// abort, so the caller exits with 130 having written nothing.
import { StringDecoder } from "node:string_decoder";

/** The stdin the command reads: a TTY (with raw mode) or a pipe. */
export interface TerminalInputStream extends NodeJS.ReadableStream {
  isTTY?: boolean;
  setRawMode?: (mode: boolean) => unknown;
}

export interface TerminalOutputStream {
  write(text: string): unknown;
  isTTY?: boolean;
}

/** The person pressed Ctrl+C or Ctrl+D, or stdin ended, at a prompt. */
export class PromptAbortedError extends Error {
  constructor() {
    super("setup.aborted");
    this.name = "PromptAbortedError";
  }
}

const CTRL_C = "\u0003";
const CTRL_D = "\u0004";
const ESCAPE = "\u001b";
const BACKSPACES = new Set(["\u007f", "\b"]);

/**
 * Buffers stdin and hands it out as lines, as one hidden line, or whole. Listens only from
 * the first read, so a command that never reads (`--help`) leaves stdin alone; `close()`
 * stops listening so the process can exit.
 */
export class TerminalInput {
  private buffer = "";
  // A character split across two chunks of bytes is joined before it is read.
  private readonly decoder = new StringDecoder("utf8");
  private ended = false;
  private interrupted = false;
  private listening = false;
  private wake: (() => void) | undefined;

  private readonly onData = (chunk: string | Buffer) => {
    this.buffer += typeof chunk === "string" ? chunk : this.decoder.write(chunk);
    this.wake?.();
  };

  private readonly onEnd = () => {
    this.ended = true;
    this.wake?.();
  };

  constructor(
    private readonly stdin: TerminalInputStream,
    private readonly stdout: TerminalOutputStream,
  ) {}

  private listen(): void {
    if (this.listening) return;
    this.listening = true;
    this.stdin.on("data", this.onData);
    this.stdin.on("end", this.onEnd);
    this.stdin.resume();
  }

  /**
   * Ctrl+C at an echoed prompt: the terminal is in cooked mode there, so it raises SIGINT
   * instead of sending "\u0003". The caller forwards the signal here; the pending read, or
   * the next one, throws `PromptAbortedError`.
   */
  interrupt(): void {
    this.interrupted = true;
    this.wake?.();
  }

  private async more(): Promise<void> {
    if (this.ended || this.interrupted) throw new PromptAbortedError();
    await new Promise<void>((resolve) => {
      this.wake = resolve;
    });
    this.wake = undefined;
    if (this.interrupted) throw new PromptAbortedError();
  }

  /** Shows the prompt and reads one line; the terminal echoes it. Ends with the stream: abort. */
  async question(prompt: string): Promise<string> {
    this.stdout.write(prompt);
    this.listen();
    for (;;) {
      if (this.interrupted) throw new PromptAbortedError();
      const end = this.buffer.indexOf("\n");
      if (end >= 0) {
        const line = this.buffer.slice(0, end).replace(/\r$/, "");
        this.buffer = this.buffer.slice(end + 1);
        return line;
      }
      if (this.ended && this.buffer.length > 0) {
        const line = this.buffer;
        this.buffer = "";
        return line;
      }
      await this.more();
    }
  }

  /**
   * Shows the prompt and reads one line in raw mode, echoing nothing. Backspace removes the
   * last character; arrow keys and other escape sequences are ignored. Ctrl+C, Ctrl+D or the
   * stream's end restore the terminal and throw `PromptAbortedError`.
   */
  async hidden(prompt: string): Promise<string> {
    this.stdout.write(prompt);
    this.stdin.setRawMode?.(true);
    this.listen();
    let typed: string[] = [];
    try {
      for (;;) {
        if (this.interrupted) throw new PromptAbortedError();
        while (this.buffer.length > 0) {
          const [char = ""] = this.buffer;
          this.buffer = this.buffer.slice(char.length);
          if (char === "\r" || char === "\n") {
            // A pasted or piped "\r\n" is one Enter. A terminal in raw mode sends "\r" alone, so
            // a later "\n" (Enter at the next, echoed prompt) is never swallowed.
            if (char === "\r" && this.buffer.startsWith("\n")) this.buffer = this.buffer.slice(1);
            this.stdout.write("\n");
            return typed.join("");
          }
          if (char === CTRL_C || char === CTRL_D) throw new PromptAbortedError();
          if (BACKSPACES.has(char)) typed = typed.slice(0, -1);
          else if (char === ESCAPE) this.skipEscapeSequence();
          else typed.push(char);
        }
        await this.more();
      }
    } catch (error) {
      typed = [];
      this.stdout.write("\n");
      throw error;
    } finally {
      this.stdin.setRawMode?.(false);
    }
  }

  // CSI (`ESC [ … final`) and SS3 (`ESC O x`) sequences, such as the arrow keys.
  private skipEscapeSequence(): void {
    const introducer = this.buffer[0];
    if (introducer === "O") {
      this.buffer = this.buffer.slice(2);
    } else if (introducer === "[") {
      const final = this.buffer.slice(1).search(/[@-~]/);
      this.buffer = final < 0 ? "" : this.buffer.slice(final + 2);
    }
  }

  /** All of stdin until it ends, for `--password-stdin`. */
  async readAll(): Promise<string> {
    this.listen();
    while (!this.ended) await this.more();
    const all = this.buffer;
    this.buffer = "";
    return all;
  }

  /** Stops reading, so the process can exit. */
  close(): void {
    if (!this.listening) return;
    this.stdin.removeListener("data", this.onData);
    this.stdin.removeListener("end", this.onEnd);
    this.stdin.pause();
    this.listening = false;
  }
}
