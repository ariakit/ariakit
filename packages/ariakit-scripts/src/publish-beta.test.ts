import { mkdtempDisposableSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { expect, test } from "vitest";
import rootPackageJson from "../../../package.json" with { type: "json" };
import { hasNewBeta, publishBeta } from "./publish-beta.ts";

const name = "made-up-package";
const version = "3.0.0-beta.1";

interface NpmOptions {
  /** The status of the answer for the version. */
  version?: number;
  /** The status and the error of the answer to a new version. */
  publish?: [status: number, error?: string];
}

/** A made-up npm that keeps what a program publishes. */
async function startNpm(options: NpmOptions = {}) {
  const { version: versionStatus = 404, publish = [201] } = options;
  const [publishStatus, error] = publish;
  const published: unknown[] = [];
  const server = createServer(async (request, response) => {
    const body = await text(request);
    const isPublish = request.method === "PUT";
    if (isPublish) {
      published.push(JSON.parse(body));
    }
    const isVersion = request.url === `/${name}/${version}`;
    const status = isPublish ? publishStatus : isVersion ? versionStatus : 404;
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify({ error }));
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (address == null || typeof address === "string") {
    throw new Error("The server has no port");
  }
  return {
    registry: `http://127.0.0.1:${address.port}`,
    published,
    [Symbol.asyncDispose]: async () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

function createPackage(fields: Record<string, unknown> = {}) {
  const folder = mkdtempDisposableSync(join(tmpdir(), "publish-beta-"));
  // Outside the repository, Corepack would start its default version of pnpm.
  const { packageManager } = rootPackageJson;
  const files = ["index.js"];
  const packageJson = { name, version, packageManager, files, ...fields };
  writeFileSync(join(folder.path, "package.json"), JSON.stringify(packageJson));
  // Otherwise, pnpm asks the made-up npm for its own version.
  writeFileSync(join(folder.path, "pnpm-workspace.yaml"), "pmOnFail: ignore\n");
  writeFileSync(join(folder.path, "index.js"), "");
  return folder;
}

test("publishes a new beta with only the tag beta", async () => {
  await using npm = await startNpm();
  using folder = createPackage();
  const options = { dir: folder.path, registry: npm.registry };
  expect(await hasNewBeta(options)).toBe(true);
  expect(npm.published).toEqual([]);
  expect(await publishBeta(options)).toBe(true);
  expect(npm.published).toEqual([
    expect.objectContaining({
      name,
      access: "public",
      "dist-tags": { beta: version },
    }),
  ]);
});

test.for([
  ["a private package", { private: true }, 404],
  ["a stable version", { version: "3.0.0" }, 404],
  ["another prerelease", { version: "3.0.0-next.1" }, 404],
  ["a beta that npm has", {}, 200],
] as const)("does not publish %s", async ([, fields, status]) => {
  await using npm = await startNpm({ version: status });
  using folder = createPackage(fields);
  const options = { dir: folder.path, registry: npm.registry };
  expect(await hasNewBeta(options)).toBe(false);
  expect(await publishBeta(options)).toBe(false);
  expect(npm.published).toEqual([]);
});

test.for([
  [409, `Cannot publish over previously staged version "${version}".`],
  [
    403,
    `You cannot publish over the previously published versions: ${version}.`,
  ],
] as const)(
  "accepts the error %i for a version that npm does not show yet",
  async (publish) => {
    await using npm = await startNpm({ publish: [...publish] });
    using folder = createPackage();
    const options = { dir: folder.path, registry: npm.registry };
    expect(await publishBeta(options)).toBe(false);
    expect(npm.published).toHaveLength(1);
  },
);

test("throws the error of npm", async () => {
  const message = "You do not have permission to publish this package.";
  await using npm = await startNpm({ publish: [403, message] });
  using folder = createPackage();
  const options = { dir: folder.path, registry: npm.registry };
  const error = publishBeta(options);
  await expect(error).rejects.toThrow(message);
  await expect(error).rejects.toThrow("Is this workflow a trusted publisher");
});

test("throws when npm does not say whether it has the version", async () => {
  await using npm = await startNpm({ version: 503 });
  using folder = createPackage();
  const options = { dir: folder.path, registry: npm.registry };
  await expect(hasNewBeta(options)).rejects.toThrow(
    `npm answered 503 for ${name}@${version}`,
  );
  await expect(publishBeta(options)).rejects.toThrow("npm answered 503");
  expect(npm.published).toEqual([]);
});
