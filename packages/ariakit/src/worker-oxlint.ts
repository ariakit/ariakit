import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { FormatRequestText } from "./format-worker.ts";

interface Position {
  line: number;
  character: number;
}

interface TextEdit {
  range: { start: Position; end: Position };
  newText: string;
}

interface CodeAction {
  edit?: { changes?: Record<string, TextEdit[]> };
}

interface Message {
  id?: number;
  method?: string;
  result?: unknown;
  error?: { message: string };
}

/** The same number as in ESLint. */
const MAX_RUNS = 10;

const FIX_ALL = "source.fixAll.oxc";

/** Speaks the language server protocol with a program. */
function startServer(file: string) {
  const child = spawn(process.execPath, [file, "--lsp"], {
    stdio: ["pipe", "pipe", "ignore"],
    windowsHide: true,
  });
  const waiting = new Map<number, (message: Message) => void>();
  let buffer = Buffer.alloc(0);
  let lastId = 0;

  const send = (message: object) => {
    const body = JSON.stringify({ jsonrpc: "2.0", ...message });
    const length = Buffer.byteLength(body);
    child.stdin.write(`Content-Length: ${length}\r\n\r\n${body}`);
  };

  const receive = (message: Message) => {
    const { id, method } = message;
    if (id == null) return;
    if (!method) {
      waiting.get(id)?.(message);
      waiting.delete(id);
      return;
    }
    // The server asks too, such as for the options of an editor. We have none.
    send({ id, result: null });
  };

  child.stdout.on("data", (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (true) {
      const start = buffer.indexOf("\r\n\r\n");
      if (start < 0) return;
      const header = buffer.subarray(0, start).toString();
      const length = Number(/content-length: *(\d+)/i.exec(header)?.[1]);
      const end = start + 4 + length;
      if (buffer.length < end) return;
      receive(JSON.parse(buffer.subarray(start + 4, end).toString()));
      buffer = buffer.subarray(end);
    }
  });
  // An older program has no server, and it ends. Then nobody answers, so this
  // process ends too, and `format.ts` sees that.
  child.on("error", () => process.exit(1));
  child.on("exit", () => process.exit(1));
  child.stdin.on("error", () => {});

  return {
    notify: (method: string, params: object) => send({ method, params }),
    request: async (method: string, params: object) => {
      const id = ++lastId;
      const answer = new Promise<Message>((resolve) => {
        waiting.set(id, resolve);
      });
      send({ id, method, params });
      const { result, error } = await answer;
      if (error) throw new Error(error.message);
      return result;
    },
  };
}

function applyEdits(text: string, edits: TextEdit[]) {
  const lines = text.split("\n");
  const starts = [0];
  for (const line of lines) {
    starts.push((starts.at(-1) ?? 0) + line.length + 1);
  }
  const getIndex = ({ line, character }: Position) =>
    Math.min((starts[line] ?? text.length) + character, text.length);
  const sorted = edits.toSorted(
    (a, b) => getIndex(b.range.start) - getIndex(a.range.start),
  );
  let result = text;
  for (const { range, newText } of sorted) {
    const before = result.slice(0, getIndex(range.start));
    result = `${before}${newText}${result.slice(getIndex(range.end))}`;
  }
  return result;
}

/**
 * Does the same as the command `oxlint --fix`, until nothing changes. The
 * command only reads files from the disk, but its server for editors also reads
 * other texts.
 */
export async function loadOxlint(
  packagePath: string,
): Promise<FormatRequestText> {
  const { bin } = JSON.parse(
    readFileSync(join(packagePath, "package.json"), "utf8"),
  );
  const server = startServer(join(packagePath, bin.oxlint));
  const root = pathToFileURL(process.cwd()).href;
  await server.request("initialize", {
    processId: process.pid,
    rootUri: root,
    workspaceFolders: [{ uri: root, name: "project" }],
    capabilities: {
      textDocument: {
        codeAction: {
          codeActionLiteralSupport: {
            codeActionKind: { valueSet: [FIX_ALL] },
          },
        },
      },
    },
  });
  server.notify("initialized", {});

  const fixOnce = async (path: string, text: string) => {
    const uri = pathToFileURL(path).href;
    const textDocument = { uri };
    server.notify("textDocument/didOpen", {
      textDocument: {
        uri,
        // The program looks at the name of the file.
        languageId: "typescriptreact",
        version: 1,
        text,
      },
    });
    const actions = (await server.request("textDocument/codeAction", {
      textDocument,
      range: {
        start: { line: 0, character: 0 },
        end: { line: text.split("\n").length, character: 0 },
      },
      context: { diagnostics: [], only: [FIX_ALL] },
    })) as CodeAction[] | null;
    server.notify("textDocument/didClose", { textDocument });
    const edits = actions?.flatMap(({ edit }) =>
      Object.values(edit?.changes ?? {}).flat(),
    );
    return applyEdits(text, edits ?? []);
  };

  return async ({ path, text }) => {
    let result = text;
    // One fix can be in the way of another one, so the next run can find more.
    // ESLint does the same in one run of its command.
    for (let run = 0; run < MAX_RUNS; run++) {
      const fixed = await fixOnce(path, result);
      if (fixed === result) break;
      result = fixed;
    }
    return result;
  };
}
