import { spawn } from "node:child_process";
import { once } from "node:events";
import { PassThrough } from "node:stream";
import { setTimeout as wait } from "node:timers/promises";
import { expect, test } from "vitest";
import { TestClient } from "./test-client.ts";

// Another part of the program, or one of its packages, prints a line: at once,
// and during a call.
const program = `
  import { serveEditor } from ${JSON.stringify(new URL("start.ts", import.meta.url).href)};

  const getAnswer = async () => {
    console.log("a line during a call");
    const message = "Something went wrong.".padEnd(10_000);
    return { ok: false, code: "SERVER", message };
  };
  serveEditor({
    getList: getAnswer,
    getDocs: getAnswer,
    readProject: getAnswer,
    siteUrl: "https://next.ariakit.com",
  });
  console.log("a line after the start");
  // Such as a connection that is not open yet.
  setInterval(() => {}, 1000);
`;

function startProgram() {
  const args = ["--input-type=module", "--eval", program];
  const child = spawn(process.execPath, args);
  const exit = once(child, "close");
  let errors = "";
  child.stderr.on("data", (data) => {
    errors += data;
  });
  return { child, exit, getErrors: () => errors };
}

test("only messages go to stdout", async () => {
  const { child, exit, getErrors } = startProgram();
  // It fails for a line that is no JSON.
  const client = new TestClient(child.stdin, child.stdout, {
    standard: "2025-11-25",
  });
  await client.open();
  const { text } = await client.callTool("list");
  expect(text).toContain("Something went wrong.");
  child.stdin.end();
  expect(await exit).toEqual([0, null]);
  expect(client.lines).toHaveLength(2);
  expect(getErrors()).toBe("a line after the start\na line during a call\n");
});

test("an editor that only stops to read ends the process", async () => {
  const { child, exit, getErrors } = startProgram();
  const client = new TestClient(child.stdin, child.stdout, {
    standard: "2025-11-25",
  });
  await client.open();
  child.stdout.destroy();
  // Nobody gets the answer.
  void client.callTool("list");
  await expect.poll(getErrors).toContain("EPIPE");
  expect(await exit).toEqual([0, null]);
});

test("an editor gets the last answers after it closed the input", async () => {
  const { child, exit, getErrors } = startProgram();
  const client = new TestClient(child.stdin, child.stdout, {
    standard: "2025-11-25",
  });
  await client.open();
  // Together, the answers are longer than what a pipe holds.
  child.stdout.pause();
  const calls = Array.from({ length: 100 }, () => client.callTool("list"));
  await expect
    .poll(() => getErrors().match(/a line during a call/g))
    .toHaveLength(calls.length);
  child.stdin.end();
  await wait(300);
  child.stdout.resume();
  expect(await exit).toEqual([0, null]);
  // One more for the first message.
  expect(client.lines).toHaveLength(calls.length + 1);
});

// On Windows, a signal ends a program at once.
test.skipIf(process.platform === "win32")(
  "a signal ends a server whose answers nobody reads",
  async () => {
    const { child, getErrors } = startProgram();
    const output = child.stdout.pipe(new PassThrough());
    const client = new TestClient(child.stdin, output, {
      standard: "2025-11-25",
    });
    await client.open();
    // Together, the answers are longer than what a pipe holds. The signal cuts
    // one in the middle, and the client must not get this half line.
    child.stdout.unpipe(output);
    for (let i = 0; i < 100; i++) {
      void client.callTool("list");
    }
    await expect
      .poll(() => getErrors().match(/a line during a call/g))
      .toHaveLength(100);
    // An editor first closes the input, and sends a signal when that is not
    // enough.
    child.stdin.end();
    await wait(300);
    expect(child.exitCode).toBe(null);
    const exit = once(child, "exit");
    child.kill("SIGTERM");
    expect(await exit).toEqual([0, null]);
  },
);
