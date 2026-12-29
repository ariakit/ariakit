import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import type { AddressInfo } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { describe, expect, test } from "vitest";
import { changeProject } from "../change-project.ts";
import type { AddOptions } from "../protocol.ts";
import { TEST_NOTICE } from "../test-utils/fixtures.ts";
import { getProgram, runProgram } from "../test-utils/program.ts";
import { createFolder, createProject, readAll } from "../test-utils/project.ts";
import {
  startSignedInServer,
  startSignInServer,
} from "../test-utils/sign-in.ts";
import {
  addFakePrettier,
  createUpdateProject,
} from "../test-utils/update-project.ts";
import { planUpdate } from "../update.ts";
import { standards, TestClient } from "./test-client.ts";

/** Starts the program as an editor does, in a folder that is no project. */
async function startProgram(env: Record<string, string> = {}) {
  const noProxy = { NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" };
  const child = spawn(process.execPath, [await getProgram(), "mcp"], {
    cwd: "/",
    // The proxy of a developer cannot reach the server of a test.
    env: { ...process.env, ...noProxy, ...env },
  });
  const exit = once(child, "close");
  let errors = "";
  child.stderr.on("data", (data) => {
    errors += data;
  });
  return {
    input: child.stdin,
    output: child.stdout,
    getErrors: () => errors,
    /** Ends the server as an editor does, and returns the exit code. */
    async close() {
      child.stdin.end();
      const [exitCode] = await exit;
      return exitCode;
    },
    /** Ends the server with a signal, as some editors do. */
    async stop(signal: NodeJS.Signals) {
      child.kill(signal);
      const [exitCode] = await exit;
      return exitCode;
    },
    [Symbol.dispose]: () => child.kill("SIGKILL"),
  };
}

test.for(standards)("the program speaks the standard %s", async (standard) => {
  await using site = await startSignInServer();
  site.server.plus = true;
  const token = site.server.addLogin();
  site.writeLogin({ token });
  using program = await startProgram();
  const client = new TestClient(program.input, program.output, { standard });
  await client.open();
  const { tools } = await client.request("tools/list");
  const names = ["list", "read", "guide", "add", "update"];
  expect(tools).toMatchObject(names.map((name) => ({ name })));
  const answers = await Promise.all([
    client.callTool("list"),
    client.callTool("read", { name: "ui/button", part: "source" }),
  ]);
  const guide = await client.callTool("guide", { topic: "design" });
  expect(guide.text).toContain("# Design");
  for (const { text, isError } of answers) {
    expect(isError).toBe(false);
    expect(text).toContain("Ariakit 2026-12-15");
  }
  expect(await program.close()).toBe(0);
  expect(program.getErrors()).toBe("");
  // `TestClient` fails for a line that is no message.
  expect(client.lines.join()).not.toContain(token);
});

describe.for(standards)("with the standard %s", (standard) => {
  test.for(["runs", "was stopped"])(
    "the program ends when the editor closes it while a call %s",
    async (state) => {
      await using site = await startSignInServer();
      site.writeLogin({ token: site.server.addLogin() });
      site.server.heldPath = "/api/cli/v1/list";
      using program = await startProgram();
      const client = new TestClient(program.input, program.output, {
        standard,
      });
      await client.open();
      // Nobody gets the answer.
      void client.callTool("list");
      await expect
        .poll(() => site.getRequests())
        .toContain("GET /api/cli/v1/list?");
      if (state === "was stopped") {
        client.stopCall();
      }
      expect(await program.close()).toBe(0);
      expect(program.getErrors()).toBe("");
    },
  );
});

test("the program ends while a connection is not open yet", async () => {
  // A server that never answers the start of TLS.
  const site = createServer();
  site.listen(0, "127.0.0.1");
  await once(site, "listening");
  // A server with a port has an address of this type.
  const { port } = site.address() as AddressInfo;
  const url = `https://127.0.0.1:${port}`;
  using home = createFolder();
  const logins = { [url]: { token: "token-1" } };
  home.write("ariakit/login.json", JSON.stringify({ format: 1, logins }));
  using program = await startProgram({
    ARIAKIT_URL: url,
    XDG_CONFIG_HOME: home.path,
  });
  const client = new TestClient(program.input, program.output, {
    standard: "2025-11-25",
  });
  await client.open();
  const connection = once(site, "connection");
  void client.callTool("list");
  const [socket] = await connection;
  const start = performance.now();
  expect(await program.close()).toBe(0);
  // Node.js gives up such a connection after 10 seconds.
  expect(performance.now() - start).toBeLessThan(5000);
  expect(program.getErrors()).toBe("");
  socket.destroy();
  site.close();
});

test("the program saves a login that comes after the editor closed it", async () => {
  await using site = await startSignInServer();
  using program = await startProgram();
  const client = new TestClient(program.input, program.output, {
    standard: "2025-11-25",
  });
  await client.open();
  await client.callTool("list");
  site.server.signIn = "allowed";
  site.server.heldPath = "/api/auth/device/token";
  void client.callTool("list");
  await expect
    .poll(() => site.getRequests())
    .toContain("POST /api/auth/device/token");
  const exitCode = program.close();
  // Now the program knows that nobody waits for the answer.
  await wait(300);
  site.server.heldPath = null;
  expect(await exitCode).toBe(0);
  expect(site.readLogin()).toMatchObject({ token: expect.any(String) });
});

// On Windows, a signal ends a program at once.
test.skipIf(process.platform === "win32").for(["SIGINT", "SIGTERM"] as const)(
  "the program leaves no lock when %s ends it during a sign-in",
  async (signal) => {
    await using site = await startSignInServer();
    site.server.heldPath = "/api/auth/device/code";
    using program = await startProgram();
    const client = new TestClient(program.input, program.output, {
      standard: "2025-11-25",
    });
    await client.open();
    void client.callTool("list");
    await expect
      .poll(() => site.getRequests())
      .toContain("POST /api/auth/device/code");
    const lockPath = `${site.loginPath}.lock`;
    expect(existsSync(lockPath)).toBe(true);
    expect(await program.stop(signal)).toBe(0);
    expect(existsSync(lockPath)).toBe(false);
  },
);

// With npx, a signal to all processes of an editor comes two times: from the
// editor, and from npm, which passes its own on.
test.skipIf(process.platform === "win32")(
  "the program saves a login that comes after the same signal came twice",
  async () => {
    await using site = await startSignInServer();
    using program = await startProgram();
    const client = new TestClient(program.input, program.output, {
      standard: "2025-11-25",
    });
    await client.open();
    await client.callTool("list");
    site.server.signIn = "allowed";
    site.server.heldPath = "/api/auth/device/token";
    void client.callTool("list");
    await expect
      .poll(() => site.getRequests())
      .toContain("POST /api/auth/device/token");
    void program.stop("SIGTERM");
    // Two signals at the same moment are only one for the program.
    await wait(300);
    const exitCode = program.stop("SIGTERM");
    await wait(300);
    site.server.heldPath = null;
    expect(await exitCode).toBe(0);
    expect(site.readLogin()).toMatchObject({ token: expect.any(String) });
    expect(existsSync(`${site.loginPath}.lock`)).toBe(false);
  },
);

interface AddCase {
  /** For the tool. */
  input: Omit<AddOptions, "client" | "project" | "signal">;
  /** For the command. */
  args: string[];
}

/** What the command finds itself in a new project with Vite. */
const viteInput = {
  css: "src/index.css",
  folders: { components: "src/components/ui" },
  useClient: false,
};

test.for<AddCase>([
  {
    input: { names: ["ui/button", "ui/dialog"], ...viteInput },
    args: ["ui/button", "ui/dialog"],
  },
  {
    // The tool adds only the components of an example.
    input: { names: ["dialog"], ...viteInput },
    args: ["ui/button", "ui/dialog"],
  },
  {
    input: {
      names: ["ui/dialog"],
      css: "src/index.css",
      folders: { components: "src/ui", styles: "src/ui/styles" },
      useClient: true,
      imports: { components: "@/ui" },
    },
    args: [
      "ui/dialog",
      "--css=src/index.css",
      "--folder=components=src/ui",
      // The tool takes the folder around the one of the components.
      "--folder=examples=src",
      "--folder=styles=src/ui/styles",
      "--import=components=@/ui",
      "--use-client",
    ],
  },
])("add writes the same files as the command: $args", async (params) => {
  const { input, args } = params;
  await using context = await startSignedInServer({ plus: true });
  context.server.notice = TEST_NOTICE;
  using forTool = createProject("vite");
  using forCommand = createProject("vite");
  const before = readAll(forTool);
  using program = await startProgram();
  const client = new TestClient(program.input, program.output, {
    standard: "2026-07-28",
  });
  await client.open();
  const project = forTool.path;
  const answer = await client.callTool("add", { ...input, project });
  expect(answer).toMatchObject({ isError: false });
  const { exitCode } = await runProgram(["add", ...args, "--no-install"], {
    cwd: forCommand.path,
  });
  expect(exitCode).toBe(0);
  const files = readAll(forTool);
  expect(files).toEqual(readAll(forCommand));
  expect(files).not.toEqual(before);
  // It never installs, and the answer has the packages.
  expect(files["package.json"]).toBe(before["package.json"]);
  expect(answer.text).toMatch(/^The files need .* @ariakit\/react@\^\d/m);
  expect(answer.text.endsWith(TEST_NOTICE)).toBe(true);

  const again = await client.callTool("add", {
    names: input.names,
    project,
  });
  expect(again.text).toMatch(/^Nothing to add\. /);
  expect(readAll(forTool)).toEqual(files);
  expect(await program.close()).toBe(0);
  expect(program.getErrors()).toBe("");
});

test("two servers add two components to one project at the same time", async () => {
  await using _context = await startSignedInServer({ plus: true });
  using folder = createProject("vite");
  using together = createProject("vite");
  using first = await startProgram();
  using second = await startProgram();
  const clients = [first, second].map(
    ({ input, output }) =>
      new TestClient(input, output, { standard: "2026-07-28" }),
  );
  await Promise.all(clients.map((client) => client.open()));
  const names = ["ui/button", "ui/dialog"];
  const project = folder.path;
  const answers = await Promise.all(
    clients.map((client, i) =>
      client.callTool("add", {
        names: names.slice(i, i + 1),
        project,
        ...viteInput,
      }),
    ),
  );
  expect(answers.map(({ isError }) => isError)).toEqual([false, false]);
  await runProgram(["add", ...names, "--no-install"], { cwd: together.path });
  expect(readAll(folder)).toEqual(readAll(together));
});

/** A project of the first version with an edit that is in the way. */
async function createConflictProject() {
  const project = await createUpdateProject({
    version: "2026-12-01",
    components: ["button", "separator"],
  });
  const path = project.getPath("components/button.tsx");
  const text = project.read(path);
  const mine = text.replace(`"touch-manipulation"`, `"touch-none"`);
  expect(mine).not.toBe(text);
  project.write(path, mine);
  return { project, path };
}

test("update shows a plan, and then writes the files", async () => {
  await using _context = await startSignedInServer({ plus: true });
  const { project: forTool, path } = await createConflictProject();
  using _forTool = forTool;
  using forPlan = (await createConflictProject()).project;
  const before = forTool.readAll();
  using program = await startProgram();
  const client = new TestClient(program.input, program.output, {
    standard: "2026-07-28",
  });
  await client.open();
  const project = forTool.path;

  const plan = await client.callTool("update", { project });
  expect(plan.isError).toBe(false);
  expect(plan.text).toContain(`\n${path} (1 place)\n`);
  expect(forTool.readAll()).toEqual(before);

  const input = { project, version: "2026-12-15", apply: true };
  const answer = await client.callTool("update", input);
  expect(answer.isError).toBe(false);
  expect(answer.text).toContain(`"touch-none"`);
  expect(answer.text).toContain("Now change these places yourself");
  const result = await changeProject({
    project: forPlan.path,
    plan: () => planUpdate({ client: "mcp", project: forPlan.path }),
  });
  expect(result.ok).toBe(true);
  const files = forTool.readAll();
  expect(files).toEqual(forPlan.readAll());
  expect(files[path]).toContain(`"touch-none"`);
  expect(files["package.json"]).toBe(before["package.json"]);
  // The number of the line is the one in the new file.
  const [, line, mine] =
    /\nLine (\d+)\nmine:\n {2}(.+)\n/.exec(answer.text) ?? [];
  expect(files[path]?.split("\n")[Number(line) - 1]).toBe(mine);

  const again = await client.callTool("update", { project });
  expect(again.text).toMatch(/^Nothing to update\. /);
  expect(await program.close()).toBe(0);
  expect(program.getErrors()).toBe("");
});

test("the output of a formatter does not get into an answer", async () => {
  await using _context = await startSignedInServer({ plus: true });
  using folder = await createUpdateProject({
    version: "2026-12-01",
    components: ["button"],
  });
  addFakePrettier(
    folder,
    `(text) => {
      require("node:fs").writeFileSync(__dirname + "/ran.txt", "yes");
      console.log("A message");
      console.error("A warning");
      return text;
    }`,
  );
  const path = folder.getPath("components/button.tsx");
  folder.write(path, `/* mine */\n${folder.read(path)}`);
  using program = await startProgram();
  const client = new TestClient(program.input, program.output, {
    standard: "2025-11-25",
  });
  await client.open();
  const project = folder.path;
  const { text, isError } = await client.callTool("update", { project });
  expect(isError).toBe(false);
  expect(text).toMatch(/^The plan for /);
  expect(folder.read("node_modules/prettier/ran.txt")).toBe("yes");
  // `TestClient` fails for a line that is no message.
  expect(client.lines.join()).not.toMatch(/A message|A warning/);
  expect(program.getErrors()).toBe("");
});

test("the program starts without a network", async () => {
  await using site = await startSignInServer();
  // Now nothing listens on its port.
  await site.server[Symbol.asyncDispose]();
  using program = await startProgram();
  const client = new TestClient(program.input, program.output, {
    standard: "2025-11-25",
  });
  await client.open();
  const { text, isError } = await client.callTool("list");
  expect(isError).toBe(true);
  const { url } = site.server;
  expect(text.replace(url, "https://next.ariakit.com")).toMatchInlineSnapshot(`
    "Cannot reach https://next.ariakit.com (ECONNREFUSED).
    Ariakit needs the network. Call this tool again. If it fails again, tell the user."
  `);
  expect(await program.close()).toBe(0);
});

test("a wrong address of the site ends the program with a text", async () => {
  const env = { ARIAKIT_URL: "nowhere" };
  expect(await runProgram(["mcp"], { env })).toEqual({
    exitCode: 1,
    stdout: "",
    stderr:
      "error: ARIAKIT_URL must start with https://. For a server on this computer, http://localhost works too.\n",
  });
});
