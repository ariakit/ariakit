import { mkdtempDisposableSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { runReleaseOrder } from "./release-order.ts";

/** The messages are of the commits that came to main after the release. */
async function checkOrder(release: string, messages: string[], total?: number) {
  const fetchMock = vi.fn(async (url: string) => {
    expect(new URL(url).pathname).toMatch(/\/compare\/release\.\.\.main$/);
    const commits = messages.map((message) => ({ commit: { message } }));
    return Response.json({ commits, total_commits: total ?? commits.length });
  });
  vi.stubGlobal("fetch", fetchMock);
  using directory = mkdtempDisposableSync(join(tmpdir(), "release-order-"));
  const output = join(directory.path, "output");
  await runReleaseOrder({
    commit: "release",
    output,
    release,
    repository: "ariakit/ariakit",
    token: "token",
  });
  return readFileSync(output, "utf8");
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("publishes only without a newer release", async () => {
  const fix = "Fix Dialog (#2)";
  const mention = "Fix the workflow\n\nPublish (#3) failed";
  expect(await checkOrder("publish", [])).toBe("outdated=false\n");
  expect(await checkOrder("publish", [fix, mention])).toBe("outdated=false\n");
  expect(await checkOrder("publish", [fix, "Publish (#3)", mention])).toBe(
    "outdated=true\n",
  );
});

test("publishes nothing when GitHub leaves out commits", async () => {
  const messages = ["Fix Dialog (#2)"];
  await expect(checkOrder("publish", messages, 251)).rejects.toThrow("251");
});

test("leaves the pull request to the release of a newer push", async () => {
  expect(await checkOrder("version", [])).toBe("outdated=false\n");
  expect(await checkOrder("version", ["Fix Dialog (#2)"])).toBe(
    "outdated=true\n",
  );
});
