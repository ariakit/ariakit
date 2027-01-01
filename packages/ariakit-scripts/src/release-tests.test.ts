import { mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { runReleaseTests, TEST_WORKFLOWS } from "./release-tests.ts";

interface Run {
  status: string;
  conclusion?: string;
  head_commit?: { message: string };
  jobs?: number;
}

type Workflow = (typeof TEST_WORKFLOWS)[number];

type Runs = Record<Workflow, Run | null>;

const success = { status: "completed", conclusion: "success" };
const failure = { status: "completed", conclusion: "failure" };
const cancelled = { status: "completed", conclusion: "cancelled" };

function stubGitHub(runs: Runs, newestCommit = "release") {
  const fetchMock = vi.fn(async (url: string) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith("/commits/main")) {
      return Response.json({ sha: newestCommit });
    }
    for (const [id, workflow] of TEST_WORKFLOWS.entries()) {
      const run = runs[workflow];
      if (pathname.endsWith(`/actions/runs/${id}/jobs`)) {
        return Response.json({ total_count: run?.jobs });
      }
      if (!pathname.endsWith(`/actions/workflows/${workflow}/runs`)) continue;
      expect(searchParams.get("branch")).toBe("main");
      expect(searchParams.get("event")).toBe("push");
      expect(searchParams.get("head_sha")).toBe("release");
      const html_url = `https://github.com/${workflow}`;
      return Response.json({
        workflow_runs: run ? [{ ...run, id, html_url }] : [],
      });
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Runs the command in a folder with these changeset files. */
function startRelease(changesets: string[] = []) {
  const directory = mkdtempDisposableSync(join(tmpdir(), "release-tests-"));
  for (const file of ["README.md", "config.json", ...changesets]) {
    writeFileSync(join(directory.path, file), "");
  }
  const output = join(directory.path, "output");
  writeFileSync(output, "");
  const run = async () => {
    using _ = directory;
    await runReleaseTests({
      changesets: directory.path,
      commit: "release",
      output,
      repository: "ariakit/ariakit",
      token: "token",
    });
    return readFileSync(output, "utf8");
  };
  const result = run();
  // A test can wait for the time before it reads the result.
  result.catch(() => {});
  return result;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("does not wait while changesets are pending", async () => {
  stubGitHub({ "ci.yml": null, "main.yml": null });
  expect(await startRelease(["300-example.md"])).toBe("release=version\n");
});

test("leaves the pull request to the release of a newer push", async () => {
  stubGitHub({ "ci.yml": null, "main.yml": null }, "newer");
  expect(await startRelease(["300-example.md"])).toBe("release=skip\n");
});

test("waits when the folder has only files that are not changesets", async () => {
  stubGitHub({ "ci.yml": success, "main.yml": failure });
  const files = ["AGENTS.md", "CLAUDE.md", "GEMINI.md", ".hidden.md"];
  await expect(startRelease(files)).rejects.toThrow("did not pass");
});

test("publishes after all tests of the commit pass", async () => {
  // A run can be missing at first, because it starts at the same time.
  const runs: Runs = { "ci.yml": null, "main.yml": success };
  stubGitHub(runs);
  const onEnd = vi.fn();
  const release = startRelease();
  void release.then(onEnd);

  await vi.advanceTimersByTimeAsync(5 * 60_000);
  expect(onEnd).not.toHaveBeenCalled();

  runs["ci.yml"] = { status: "in_progress" };
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  expect(onEnd).not.toHaveBeenCalled();

  runs["ci.yml"] = success;
  await vi.advanceTimersByTimeAsync(60_000);
  expect(await release).toBe("release=publish\n");
});

test("does not publish when the tests fail", async () => {
  for (const workflow of TEST_WORKFLOWS) {
    const running = { status: "in_progress" };
    stubGitHub({ "ci.yml": running, "main.yml": running, [workflow]: failure });
    await expect(startRelease(), workflow).rejects.toThrow(
      `https://github.com/${workflow}`,
    );
  }
});

test("skips a release whose tests a newer push replaced", async () => {
  const replaced = { ...cancelled, jobs: 0 };
  stubGitHub({ "ci.yml": replaced, "main.yml": success }, "newer");
  expect(await startRelease()).toBe("release=skip\n");
});

test("fails when someone cancels the tests, also after a newer push", async () => {
  const stopped = { ...cancelled, jobs: 19 };
  const message = "Publish (#1)\n\nDescription";
  const publish = { ...cancelled, jobs: 0, head_commit: { message } };
  for (const run of [stopped, publish]) {
    stubGitHub({ "ci.yml": run, "main.yml": success }, "newer");
    await expect(startRelease()).rejects.toThrow("https://github.com/ci.yml");
  }
});

test("continues after some failed requests", async () => {
  const fetchMock = stubGitHub({ "ci.yml": success, "main.yml": success });
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 502 }));
  const release = startRelease();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(await release).toBe("release=publish\n");
});

test("stops when GitHub refuses every request", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 403 })),
  );
  const release = startRelease();
  await vi.advanceTimersByTimeAsync(60 * 60_000);
  await expect(release).rejects.toThrow("403");
});

test("keeps the tests of a release when a newer push comes", () => {
  const readWorkflow = (name: string) => {
    return readFileSync(
      join(import.meta.dirname, "../../../.github/workflows", name),
      "utf8",
    );
  };
  // The title of the pull request starts the message of its commit.
  expect(readWorkflow("release.yml")).toContain("pr-title: Publish\n");
  for (const workflow of TEST_WORKFLOWS) {
    expect(readWorkflow(workflow), workflow).toContain(
      "startsWith(github.event.head_commit.message, 'Publish (#') && github.sha || github.ref }}",
    );
  }
});
