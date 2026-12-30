import { once } from "node:events";
import type { IncomingHttpHeaders } from "node:http";
import { createServer } from "node:http";
import { join } from "node:path";
import type { LoginFile } from "../../src/protocol.ts";
import { CLIENT_HEADER } from "../../src/protocol.ts";
import { getContext } from "./context.ts";
import { writeJson } from "./files.ts";
import type { Machine } from "./machine.ts";
import { createMachine } from "./machine.ts";

interface Failure {
  /** The number of the first request that fails. All later ones fail too. */
  first: number;
  /** Cuts the connection. Otherwise, the request never gets an answer. */
  isCut: boolean;
  onRequest: () => void;
}

/**
 * Starts a server between a machine and the local server, which can fail as a
 * bad network does. It has a machine of its own, with the same login.
 */
export async function startProxy(machine: Machine, configPath: string) {
  const { url: serverUrl } = getContext();
  // The server takes only 60 requests in a minute.
  const answers = new Map<string, Promise<{ status: number; body: string }>>();
  let count = 0;
  let failure: Failure | undefined;

  const ask = async (path: string, requestHeaders: IncomingHttpHeaders) => {
    const headers: Record<string, string> = {};
    // The others are about the connection.
    for (const name of ["authorization", "user-agent", CLIENT_HEADER]) {
      const value = requestHeaders[name.toLowerCase()];
      if (typeof value === "string") headers[name] = value;
    }
    const response = await fetch(serverUrl + path, { headers });
    return { status: response.status, body: await response.text() };
  };

  const server = createServer(async (request, response) => {
    count++;
    if (failure && count >= failure.first) {
      if (failure.isCut) request.socket.destroy();
      return failure.onRequest();
    }
    // A command with a login only reads.
    const { method, url: path = "", headers } = request;
    if (method !== "GET") return request.socket.destroy();
    const answer = answers.get(path) ?? ask(path, headers);
    answers.set(path, answer);
    const { status, body } = await answer;
    response.writeHead(status, { "content-type": "application/json" });
    response.end(body);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (typeof address !== "object" || !address) throw new Error("No address");
  const url = `http://127.0.0.1:${address.port}`;

  const { token } = machine.readLogin();
  const loginFile: LoginFile = { format: 1, logins: { [url]: { token } } };
  writeJson(join(configPath, "ariakit"), "login.json", loginFile);

  return {
    machine: createMachine(configPath, url),
    /**
     * Fails from this request on, counted from now. Resolves when it comes.
     */
    fail(first: number, isCut: boolean) {
      const { promise, resolve } = Promise.withResolvers<void>();
      count = 0;
      failure = { first, isCut, onRequest: resolve };
      return promise;
    },
    /** Works as the server again. */
    repair() {
      failure = undefined;
    },
    [Symbol.dispose]() {
      server.close();
      server.closeAllConnections();
    },
  };
}
