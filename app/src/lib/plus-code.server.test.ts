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
import { expect, test } from "vitest";
import { answerPlusCode } from "./plus-code.server.ts";
import type { PlusCodeParams } from "./plus-code.server.ts";
import { createTestStore } from "./versions.test-helper.ts";
import { createBucketStore } from "./versions.ts";

const latest = "2026-12-15";

/** Asks as a person with Ariakit Plus. */
async function ask(name: string, params: Partial<PlusCodeParams> = {}) {
  const response = await answerPlusCode({
    name,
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
  const answer = await ask("dialog/wizard");
  expect(answer.status).toBe(200);
  expect(answer.cache).toBe("private, no-store");
  expect(answer.body).toContain('<span class="line">');
  expect(answer.code).toContain("export default function Example()");
  // The paths that the site shows, and not the ones of the saved version.
  expect(answer.code).toMatch(/from "\.\/ui\/dialog\.tsx"/);
  expect(answer.code).not.toContain("components/dialog.tsx");
});

test("sends no code without Ariakit Plus, and does not read it", async () => {
  const store = createTestStore();
  const signedOut = await ask("dialog/wizard", {
    store,
    isSignedIn: false,
  });
  expect(signedOut).toMatchObject({
    status: 401,
    cache: "private, no-store",
    body: '{"error":"signedOut"}',
  });
  const withoutPlus = await ask("dialog/wizard", {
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
  ["an unknown example", "dialog/unknown"],
  ["a name of all objects", "constructor"],
  ["a path out of the example", "dialog/wizard/../side-sheet"],
  ["no name", ""],
  ["a component", "ui/button"],
])("says that no version has %s", async (_, name) => {
  const answer = await ask(name);
  expect(answer).toMatchObject({ status: 404, body: '{"error":"unsaved"}' });
});

test("says the same before the first saved version", async () => {
  const store = createBucketStore(undefined);
  const answer = await ask("dialog/wizard", { store });
  expect(answer).toMatchObject({ status: 404, body: '{"error":"unsaved"}' });
});

test("reads an example that is free in the saved version", async () => {
  const answer = await ask("dialog/side-sheet");
  expect(answer.status).toBe(200);
  expect(answer.code).toContain("export default function Example()");
});

test("writes the paths that the site shows", async () => {
  const store = createTestStore();
  const path = `versions/${latest}/manifest.json`;
  const manifest = (await store.read(path)) as Manifest;
  const id = "examples/dialog/wizard.tsx";
  const imports = {
    "../../utils/keys.ts": "utils/keys.ts",
    "../../components/layer.styles.ts": "components/layer.styles.ts",
    "../../components/dialog.tsx": "components/dialog.tsx",
    // This one is in the folder of the recipe, and the site shows it by its
    // name.
    "../dialog/steps.ts": "examples/dialog/steps.ts",
    "./wizard/steps/first.tsx": "examples/dialog/wizard/steps/first.tsx",
    "./wizard.server.ts": "examples/dialog/wizard.server.ts",
  } as const;
  const file = manifest.files[id];
  if (!file) throw new Error(`The fixtures have no ${id}`);
  file.imports = imports;
  store.files[path] = manifest;
  store.files[`versions/${latest}/plus/dialog/wizard.json`] = {
    [id]: [
      ...Object.keys(imports).map((path) => `import "${path}";`),
      'const text = "../../components/dialog.tsx";',
    ].join("\n"),
  };
  const answer = await ask("dialog/wizard", { store });
  expect(answer.code.split("\n")).toEqual([
    'import "./ui/utils/keys.ts";',
    'import "./ui/layer.styles.ts";',
    'import "./ui/dialog.tsx";',
    'import "./steps.ts";',
    'import "./steps/first.tsx";',
    'import "./index.server.ts";',
    'const text = "../../components/dialog.tsx";',
  ]);
});
