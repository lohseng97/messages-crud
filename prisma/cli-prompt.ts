import readline from "node:readline";
import { Writable } from "node:stream";

// One shared line reader for the whole CLI run. Lines are buffered, so piped input
// with several answers still works, and running out of input is an error, not a silent exit.
let muted = false;
let rl: readline.Interface | undefined;
const buffered: string[] = [];
let ended = false;
let waiting: { resolve: (line: string) => void; reject: (e: Error) => void } | undefined;

function reader() {
  if (rl) return rl;
  const output = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });
  rl = readline.createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
  rl.on("line", (line) => {
    if (waiting) {
      waiting.resolve(line);
      waiting = undefined;
    } else buffered.push(line);
  });
  rl.on("close", () => {
    ended = true;
    waiting?.reject(new Error("Input ended before all answers were given"));
    waiting = undefined;
  });
  return rl;
}

function nextLine(): Promise<string> {
  const line = buffered.shift();
  if (line !== undefined) return Promise.resolve(line);
  if (ended) return Promise.reject(new Error("Input ended before all answers were given"));
  return new Promise((resolve, reject) => {
    waiting = { resolve, reject };
  });
}

// Print a label and read one line. Hidden prompts (passwords) are not echoed.
export async function ask(label: string, hidden = false): Promise<string> {
  reader();
  process.stdout.write(label);
  muted = hidden;
  try {
    return await nextLine();
  } finally {
    muted = false;
    if (hidden) process.stdout.write("\n");
  }
}

export function closePrompt() {
  rl?.close();
}
