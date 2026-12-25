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

/** Serves one editor, with the standard that it speaks. */
export function startServer(params: ServerParams, transport: Transport) {
  return serveStdio((context) => createServer(params, context), {
    transport,
    onerror: (error) => console.error(error.message),
  });
}

/** Serves the editor that started this process, and ends with it. */
export function serveEditor(params: Omit<ServerParams, "onCall">) {
  const calls = new Set<Promise<unknown>>();
  const onCall = async (call: Promise<unknown>) => {
    calls.add(call);
    await Promise.allSettled([call]);
    calls.delete(call);
  };
  const output = takeStdout();
  const transport = new StdioServerTransport(process.stdin, output);
  startServer({ ...params, onCall }, transport);
  // The one of the library. It stops all calls.
  const { onclose } = transport;
  // Also when a write to stdout fails, because the editor closed it.
  transport.onclose = async () => {
    onclose?.();
    // A stopped call can still save a login.
    await Promise.allSettled(calls);
    // Without an exit, a connection that is not open yet holds the process. An
    // exit too early loses the answers that the editor did not read yet.
    output.end(() => process.exit());
  };
}
