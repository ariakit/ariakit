import { CLIENT_HEADER } from "ariakit/protocol";
import type { Client } from "ariakit/protocol";
import { getVersion, versionList } from "ariakit/test-utils/fixtures";
import { expect, test } from "vitest";
import { answerLocally } from "./answer.ts";
import type { LocalApi } from "./answer.ts";
import type { LocalStore } from "./versions.ts";

const latest = "2026-12-15";

function createApi(prepare: LocalStore["prepare"] = async () => latest) {
  const read = async (path: string) => {
    if (path === "versions.json") return { ...versionList, latest };
    const [, id = "", name] = path.match(/^versions\/([^/]+)\/(\w+)/) ?? [];
    if (!versionList.versions.some((version) => version.id === id)) return null;
    const version = getVersion(id as typeof latest);
    if (name === "manifest") return version.manifest;
    return name === "docs" ? version.docs : version.files;
  };
  const open = async () => new Blob([JSON.stringify({ units: [] })]).stream();
  return { notice: "local", buildTimeout: 1, store: { prepare, read, open } };
}

async function ask(path: string, api: LocalApi, client: Client = "cli") {
  const headers = { [CLIENT_HEADER]: client };
  const request = new Request(`https://example.com${path}`, { headers });
  const response = await answerLocally(request, api);
  return { status: response.status, body: await response.json() };
}

test("answers with the notice of the local version", async () => {
  const { status, body } = await ask("/api/cli/v1/list", createApi());
  expect(status).toBe(200);
  expect(body).toMatchObject({ version: latest, latest, notice: "local" });
  const older = await ask("/api/cli/v1/list?version=2026-12-01", createApi());
  expect(older.body.notice).toBe(
    "local The project still has an older version of this checkout. To get the newest one, run: pnpm -w ariakit update --cwd <project>",
  );
});

test("answers with the saved model, without the notice", async () => {
  const path = `/api/cli/v1/model?version=${latest}&part=plus`;
  expect(await ask(path, createApi())).toEqual({
    status: 200,
    body: { units: [] },
  });
});

test("needs no account", async () => {
  const session = await ask("/api/cli/v1/session", createApi());
  expect(session).toMatchObject({ status: 200, body: { plus: true } });
});

test("refuses what it does not know", async () => {
  const { status, body } = await ask("/api/auth/device/code", createApi());
  expect(status).toBe(400);
  expect(body.code).toBe("REQUEST");
  const version = await ask("/api/cli/v1/list?version=local-0", createApi());
  expect(version.body).toMatchObject({
    code: "VERSION",
    message: expect.stringContaining("another checkout"),
  });
});

test("says why the checkout has no files", async () => {
  const api = createApi(async () => {
    throw new Error("The import ./a leads nowhere");
  });
  expect((await ask("/api/cli/v1/list", api)).body).toEqual({
    code: "SERVER",
    message:
      "This checkout cannot build its files: The import ./a leads nowhere",
  });
});

test("does not let an editor wait for a slow build", async () => {
  const build = Promise.withResolvers<string>();
  const api = createApi(() => build.promise);
  const { body } = await ask("/api/cli/v1/list", api, "mcp");
  expect(body).toEqual({
    code: "LIMIT",
    message: "This checkout is still building its files.",
  });
  const answer = ask("/api/cli/v1/list", api);
  build.resolve(latest);
  expect((await answer).status).toBe(200);
});
