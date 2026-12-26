/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Manifest } from "ariakit/protocol";
import { getVersion, lockFiles } from "ariakit/test-utils/fixtures";
import { expect, test } from "vitest";
import { answerPlusCode } from "./plus-code.server.ts";
import type { PlusCodeParams } from "./plus-code.server.ts";
import { createTestStore } from "./versions.test-helper.ts";
import { createBucketStore } from "./versions.ts";

const latest = "2026-12-15";

/** Asks as a person with Ariakit Plus. */
async function ask(
  name: string,
  file: string,
  params: Partial<PlusCodeParams> = {},
) {
  const response = await answerPlusCode({
    search: new URLSearchParams({ name, file }),
    store: createTestStore(),
    isSignedIn: true,
    hasPlus: async () => true,
    ...params,
  });
  const body = await response.text();
  return {
    status: response.status,
    cache: response.headers.get("cache-control"),
    body,
    // The code of the lines, without the elements of the highlighter.
    code: body
      .split(/<[^>]*>/)
      .join("")
      .replaceAll("&#x3C;", "<")
      .replaceAll("&#x26;", "&"),
  };
}

test("sends the highlighted code to a person with Ariakit Plus", async () => {
  const answer = await ask("dialog/wizard", "index.tsx");
  expect(answer.status).toBe(200);
  expect(answer.cache).toBe("private, no-store");
  expect(answer.body).toContain('<span class="line">');
  expect(answer.code).toContain("export default function Example()");
  // The paths of the other tabs, and not the ones of the saved version.
  expect(answer.code).toMatch(/from "\.\/dialog\.tsx"/);
  expect(answer.code).not.toContain("components/dialog.tsx");
});

test("sends no code without Ariakit Plus, and does not read it", async () => {
  const store = createTestStore();
  const signedOut = await ask("dialog/wizard", "index.tsx", {
    store,
    isSignedIn: false,
  });
  expect(signedOut).toMatchObject({
    status: 401,
    cache: "private, no-store",
    body: '{"error":"signedOut"}',
  });
  const withoutPlus = await ask("dialog/wizard", "index.tsx", {
    store,
    hasPlus: async () => false,
  });
  expect(withoutPlus).toMatchObject({
    status: 403,
    cache: "private, no-store",
    body: '{"error":"plus"}',
  });
  expect(store.paths).toEqual([]);
});

test.each([
  ["an unknown example", "dialog/unknown", "index.tsx"],
  ["an unknown file", "dialog/wizard", "unknown.ts"],
  ["a name of all objects", "constructor", "index.tsx"],
  ["a path out of the example", "dialog/wizard", "../side-sheet.tsx"],
  ["no name", "", ""],
])("says that no version has %s", async (_, name, file) => {
  const answer = await ask(name, file);
  expect(answer).toMatchObject({ status: 404, body: '{"error":"unsaved"}' });
});

test("says the same before the first saved version", async () => {
  const store = createBucketStore(undefined);
  const answer = await ask("dialog/wizard", "index.tsx", { store });
  expect(answer).toMatchObject({ status: 404, body: '{"error":"unsaved"}' });
});

test("finds the files of an example with more than one", async () => {
  const server = await ask("code-block", "index.server.ts");
  expect(server.code).toContain("export");
  // This one is in the folder of the recipe, and the site shows it by its name.
  const helper = await ask("navigation/top-bar", "router.tsx");
  expect(helper.code).toContain("export");
  const entry = await ask("navigation/top-bar", "index.tsx");
  expect(entry.code).toContain('from "./router.tsx"');
});

test("reads a helper that a free example has too", async () => {
  const store = createTestStore();
  const path = `versions/${latest}/manifest.json`;
  const manifest = (await store.read(path)) as Manifest;
  // Only `files.json` has it, because everybody gets it.
  manifest.items["dialog/wizard"]?.own.push("examples/navigation/router.tsx");
  store.files[path] = manifest;
  const helper = await ask("dialog/wizard", "router.tsx", { store });
  expect(helper.status).toBe(200);
  // The entry has this name in the version, but not on the site.
  const entry = await ask("dialog/wizard", "wizard.tsx", { store });
  expect(entry.status).toBe(404);
});

test("reads an example that is free in the saved version", async () => {
  const answer = await ask("dialog/side-sheet", "index.tsx");
  expect(answer.status).toBe(200);
  expect(answer.code).toContain("export default function Example()");
});

test("writes the names that the site gives to shared files", async () => {
  const store = createTestStore();
  const path = `versions/${latest}/manifest.json`;
  const manifest = (await store.read(path)) as Manifest;
  const id = "examples/dialog/wizard.tsx";
  const imports = {
    "../../utils/keys.ts": "utils/keys.ts",
    "../../utils/highlight.server.ts": "utils/highlight.server.ts",
    "../../components/layer.styles.ts": "components/layer.styles.ts",
    "../../components/dialog.tsx": "components/dialog.tsx",
  } as const;
  const file = manifest.files[id];
  if (!file) throw new Error(`The fixtures have no ${id}`);
  file.imports = imports;
  store.files[path] = manifest;
  store.files[`versions/${latest}/plus/dialog/wizard.json`] = {
    [id]: Object.keys(imports)
      .map((path) => `import "${path}";`)
      .join("\n"),
  };
  const answer = await ask("dialog/wizard", "index.tsx", { store });
  // A saved version has each helper and style recipe in a file of its own.
  expect(answer.code.split("\n")).toEqual([
    'import "./utils.ts";',
    'import "./highlight.server.ts";',
    'import "./layer.tsx";',
    'import "./dialog.tsx";',
  ]);
});

test("reads the files of a component that needs Ariakit Plus", async () => {
  const store = createTestStore();
  const helper = "utils/use-description.ts";
  const { manifest, files, plus } = lockFiles(getVersion(latest), [
    "components/dialog.tsx",
    "components/dialog.styles.ts",
    "styles/dialog.css",
    helper,
  ]);
  const folder = `versions/${latest}`;
  store.files[`${folder}/manifest.json`] = manifest;
  store.files[`${folder}/files.json`] = files;
  store.files[`${folder}/plus/ui.json`] = plus;
  const component = await ask("dialog/wizard", "dialog.tsx", { store });
  expect(component.status).toBe(200);
  expect(component.code).toContain("export function Dialog(");
  // The free helpers are in one file on the site, but this one is alone.
  expect(component.code).toContain('from "./use-description.ts"');
  for (const file of ["dialog.css", "use-description.ts"]) {
    expect(await ask("dialog/wizard", file, { store })).toMatchObject({
      status: 200,
    });
  }
  // The site has a page for each free file, so nobody asks here.
  const free = await ask("dialog/wizard", "button.tsx", { store });
  expect(free.status).toBe(404);
  const locked = await ask("dialog/wizard", "dialog.tsx", {
    store,
    hasPlus: async () => false,
  });
  expect(locked.status).toBe(403);
});

test("writes the imports of a file in a folder from there", async () => {
  const store = createTestStore();
  const path = `versions/${latest}/manifest.json`;
  const manifest = (await store.read(path)) as Manifest;
  const id = "examples/dialog/wizard/steps/first.tsx" as const;
  manifest.items["dialog/wizard"]?.own.push(id);
  manifest.files[id] = {
    hash: "0".repeat(64),
    license: "Ariakit Plus",
    exports: [],
    imports: {
      "../../../../components/button.tsx": "components/button.tsx",
      "../../wizard.tsx": "examples/dialog/wizard.tsx",
    },
  };
  store.files[path] = manifest;
  store.files[`versions/${latest}/plus/dialog/wizard.json`] = {
    [id]: [
      'import { Button } from "../../../../components/button.tsx";',
      'import Example from "../../wizard.tsx";',
      'const text = "../../wizard.tsx";',
    ].join("\n"),
  };
  const answer = await ask("dialog/wizard", "steps/first.tsx", { store });
  expect(answer.code).toBe(
    [
      'import { Button } from "../button.tsx";',
      'import Example from "../index.tsx";',
      'const text = "../../wizard.tsx";',
    ].join("\n"),
  );
});
