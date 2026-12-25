import { Writable } from "node:stream";
import type { Transport } from "@modelcontextprotocol/server";
import {
  StdioServerTransport,
  serveStdio,
} from "@modelcontextprotocol/server/stdio";
import type { ServerParams } from "./server.ts";
import { createServer } from "./server.ts";

/**
 * Keeps stdout for the protocol. One other line there breaks the connection, so
 * all other code of this process writes to stderr.
 */
function takeStdout() {
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = process.stderr.write.bind(process.stderr);
  // An editor can close its end first. The transport gets the error from the
  // callback below, and here it would end the process with an error.
  process.stdout.on("error", () => {});
  return new Writable({
    write: (chunk, encoding, callback) => {
      write(chunk, encoding, callback);
    },
  });
}

function createTransport() {
  return new StdioServerTransport(process.stdin, takeStdout());
}

/**
 * Serves one editor, with the standard that it speaks, until it closes stdin.
 */
export function startServer(
  params: ServerParams,
  transport: Transport = createTransport(),
) {
  return serveStdio((context) => createServer(params, context), {
    transport,
    onerror: (error) => console.error(error.message),
  });
}
