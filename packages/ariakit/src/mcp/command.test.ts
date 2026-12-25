import { spawn } from "node:child_process";
import { once } from "node:events";
import { describe, expect, test } from "vitest";
import { getProgram, runProgram } from "../test-utils/program.ts";
import { startSignInServer } from "../test-utils/sign-in.ts";
import { standards, TestClient } from "./test-client.ts";

/** Starts the program as an editor does, in a folder that is no project. */
async function startProgram() {
  const child = spawn(process.execPath, [await getProgram(), "mcp"], {
    cwd: "/",
    // The proxy of a developer cannot reach the server of a test.
    env: { ...process.env, NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" },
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
    [Symbol.dispose]: () => child.kill(),
  };
}

test.for(standards)("the program speaks the standard %s", async (standard) => {
  await using site = await startSignInServer();
  const token = site.server.addLogin();
  site.writeLogin({ token });
  using program = await startProgram();
  const client = new TestClient(program.input, program.output, { standard });
  await client.open();
  const { tools } = await client.request("tools/list");
  expect(tools).toMatchObject([{ name: "list" }, { name: "read" }]);
  const answers = await Promise.all([
    client.callTool("list"),
    client.callTool("read", { name: "ui/button", part: "source" }),
  ]);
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
