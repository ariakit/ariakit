import { spawn } from "node:child_process";
import { once } from "node:events";
import { expect, test } from "vitest";
import { TestClient } from "./test-client.ts";

// Another part of the program, or one of its packages, prints a line: at once,
// and during a call.
const program = `
  import { startServer } from ${JSON.stringify(new URL("start.ts", import.meta.url).href)};

  const getAnswer = async () => {
    console.log("a line during a call");
    return { ok: false, code: "SERVER", message: "Something went wrong." };
  };
  startServer({
    getList: getAnswer,
    getDocs: getAnswer,
    readConfig: () => ({ ok: true, value: null }),
    siteUrl: "https://next.ariakit.com",
  });
  console.log("a line after the start");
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

test("an editor can stop to read before it closes the input", async () => {
  const { child, exit, getErrors } = startProgram();
  const client = new TestClient(child.stdin, child.stdout, {
    standard: "2025-11-25",
  });
  await client.open();
  child.stdout.destroy();
  // Nobody gets the answer.
  void client.callTool("list");
  await expect.poll(getErrors).toContain("EPIPE");
  child.stdin.end();
  expect(await exit).toEqual([0, null]);
});
