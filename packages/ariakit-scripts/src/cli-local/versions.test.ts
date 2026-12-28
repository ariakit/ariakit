import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { getVersion } from "ariakit/test-utils/fixtures";
import { expect, test } from "vitest";
import { createLocalStore } from "./versions.ts";

/** A checkout with one recipe, and a store that counts its builds. */
function createCheckout() {
  const temp = fs.mkdtempDisposableSync(join(os.tmpdir(), "cli-local-"));
  const write = (path: string, text: string) => {
    fs.mkdirSync(join(temp.path, path, ".."), { recursive: true });
    fs.writeFileSync(join(temp.path, path), text);
  };
  execFileSync("git", ["init", "-q"], { cwd: temp.path });
  write(".gitignore", "node_modules\n");
  write("app/src/recipes/dialog/index.react.tsx", "first");
  const builds: string[] = [];
  const checkout = {
    write,
    builds,
    /** Runs while the version is built. */
    onBuild: async () => {},
    path: temp.path,
    [Symbol.dispose]: () => temp[Symbol.dispose](),
  };
  const store = createLocalStore({
    rootDir: temp.path,
    cacheDir: join(temp.path, "node_modules/.cache/ariakit-local"),
    build: async (id, dir) => {
      builds.push(id);
      await checkout.onBuild();
      const { manifest } = getVersion("2026-12-15");
      fs.mkdirSync(dir);
      const text = JSON.stringify({ ...manifest, version: id });
      fs.writeFileSync(join(dir, "manifest.json"), text);
    },
  });
  return Object.assign(checkout, { store });
}

const recipe = "app/src/recipes/dialog/index.react.tsx";

test("builds a version only when its source changed", async () => {
  using checkout = createCheckout();
  const { store, builds, write } = checkout;
  const [first, same] = await Promise.all([store.prepare(), store.prepare()]);
  expect(first).toMatch(/^local-[a-f\d]{10}$/);
  expect(same).toBe(first);
  write("app/src/sandbox/dialog/index.react.tsx", "no part of a version");
  write("app/src/recipes/dialog/react.chrome.test.ts", "no part of a version");
  expect(await store.prepare()).toBe(first);
  expect(builds).toEqual([first]);

  write(recipe, "second");
  const second = await store.prepare();
  write("app/src/recipes/tabs/index.react.tsx", "new");
  const third = await store.prepare();
  fs.rmSync(join(checkout.path, "app/src/recipes/tabs/index.react.tsx"));
  expect(await store.prepare()).toBe(second);
  expect(builds).toEqual([first, second, third]);
});

test("lists the version of the source as the newest one", async () => {
  using checkout = createCheckout();
  const { store, write } = checkout;
  const first = await store.prepare();
  write(recipe, "second");
  const second = await store.prepare();
  const getIds = async () => {
    const list = await store.read("versions.json");
    expect(list).toMatchObject({ format: 1 });
    const { latest, versions } = list as {
      latest: string;
      versions: { id: string }[];
    };
    return { latest, ids: versions.map(({ id }) => id) };
  };
  expect(await getIds()).toEqual({ latest: second, ids: [first, second] });
  write(recipe, "first");
  expect(await getIds()).toEqual({ latest: first, ids: [second, first] });
  expect(await store.read(`versions/${second}/manifest.json`)).toMatchObject({
    version: second,
  });
  expect(await store.read("versions/local-0/manifest.json")).toBeNull();
});

test("does not keep a version whose source changed during the build", async () => {
  using checkout = createCheckout();
  const { store, builds, write } = checkout;
  checkout.onBuild = async () => {
    if (builds.length > 1) return;
    write(recipe, "changed");
  };
  const id = await store.prepare();
  expect(builds).toHaveLength(2);
  expect(id).toBe(builds[1]);
  write(recipe, "first");
  expect(await store.prepare()).toBe(builds[0]);
  expect(builds).toHaveLength(3);
});

test("builds again after an error", async () => {
  using checkout = createCheckout();
  checkout.onBuild = async () => {
    throw new Error("broken");
  };
  await expect(checkout.store.prepare()).rejects.toThrow("broken");
  checkout.onBuild = async () => {};
  expect(await checkout.store.prepare()).toBe(checkout.builds[0]);
});

test("works next to files that it does not know", async () => {
  using checkout = createCheckout();
  const id = await checkout.store.prepare();
  const versions = "node_modules/.cache/ariakit-local/versions";
  // Such as a version of a branch with another contract.
  checkout.write(`${versions}/local-0/manifest.json`, "{}");
  checkout.write(`${versions}/.DS_Store`, "");
  const list = await checkout.store.read("versions.json");
  expect(list).toMatchObject({
    latest: id,
    versions: [{ id: "local-0" }, { id }],
  });
});

test("removes the oldest versions", async () => {
  using checkout = createCheckout();
  const ids: string[] = [];
  for (let i = 0; i < 22; i++) {
    checkout.write(recipe, `${i}`);
    const id = await checkout.store.prepare();
    ids.push(id);
    // Versions of the same moment have no order.
    const dir = "node_modules/.cache/ariakit-local/versions";
    fs.utimesSync(join(checkout.path, dir, id), i, i);
  }
  const list = await checkout.store.read("versions.json");
  expect(list).toMatchObject({
    versions: ids.slice(2).map((id) => ({ id })),
  });
});

test.each([
  ["example", "recipes/dialog/steps/index.react.tsx"],
  ["component", "ui/components/steps.ariakit.react.tsx"],
  ["guide", "guides/design.md"],
])("builds a version when a Plus %s changed", async (_, file) => {
  using checkout = createCheckout();
  const { store, write, path } = checkout;
  // A checkout without access has the folder, but not the files.
  const plusDir = join(path, "app/src/plus");
  fs.mkdirSync(plusDir);
  const first = await store.prepare();
  execFileSync("git", ["init", "-q"], { cwd: plusDir });
  write(`app/src/plus/${file}`, "first");
  const second = await store.prepare();
  write(`app/src/plus/${file}`, "second");
  const third = await store.prepare();
  expect(new Set([first, second, third]).size).toBe(3);
});
