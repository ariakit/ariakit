import { spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { vi } from "vitest";
import { createFolder } from "./project.ts";
import { startServer } from "./server.ts";

/**
 * Starts the server, and lets the program use it with an empty home folder.
 * Each code can be checked again at once.
 */
export async function startSignInServer() {
  const server = await startServer();
  const home = createFolder();
  server.interval = 0;
  vi.stubEnv("ARIAKIT_URL", server.url);
  vi.stubEnv("XDG_CONFIG_HOME", home.path);
  vi.stubEnv("XDG_CACHE_HOME", home.path);
  return {
    server,
    home,
    /** The path of the login file. */
    loginPath: join(home.path, "ariakit/login.json"),
    readLogin(): unknown {
      const { logins } = JSON.parse(home.read("ariakit/login.json"));
      return logins[server.url];
    },
    writeLogin(login: object) {
      const file = { format: 1, logins: { [server.url]: login } };
      home.write("ariakit/login.json", JSON.stringify(file));
    },
    /** What the program asked the server, such as `GET /api/cli/v1/session`. */
    getRequests: () =>
      server.requests.map(({ method, path }) => `${method} ${path}`),
    async [Symbol.asyncDispose]() {
      vi.unstubAllEnvs();
      home[Symbol.dispose]();
      await server[Symbol.asyncDispose]();
    },
  };
}

/** The same, with a login that works. */
export async function startSignedInServer({ plus = false } = {}) {
  const context = await startSignInServer();
  context.server.plus = plus;
  context.writeLogin({ token: context.server.addLogin() });
  return context;
}

/**
 * Starts a server that has the same answer for each request, and lets the
 * program use it with a login.
 */
export async function startFixedServer(status: number, body: string) {
  const server = createServer((_request, response) => {
    response.writeHead(status).end(body);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  // A server with a port has an address of this type.
  const { port } = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${port}`;
  const home = createFolder();
  const file = { format: 1, logins: { [url]: { token: "token-1" } } };
  home.write("ariakit/login.json", JSON.stringify(file));
  vi.stubEnv("ARIAKIT_URL", url);
  vi.stubEnv("XDG_CONFIG_HOME", home.path);
  vi.stubEnv("XDG_CACHE_HOME", home.path);
  return {
    url,
    async [Symbol.asyncDispose]() {
      vi.unstubAllEnvs();
      home[Symbol.dispose]();
      await server[Symbol.asyncDispose]();
    },
  };
}

/** Runs one expression of a module in a new process, and returns its result. */
export async function runInProcess(module: string, expression: string) {
  const { href } = new URL(`../${module}`, import.meta.url);
  const code = `
    const module = await import(${JSON.stringify(href)});
    console.log(JSON.stringify(await module.${expression}));
  `;
  const args = ["--input-type=module", "--eval", code];
  const child = spawn(process.execPath, args, {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const result: unknown = JSON.parse(await text(child.stdout));
  return result;
}
