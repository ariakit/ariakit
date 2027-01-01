/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import fs from "node:fs/promises";
import os from "node:os";
import { dirname, join } from "node:path";
import type { LoaderContext } from "astro/loaders";
import { afterEach, expect, test, vi } from "vitest";
import {
  discoverPreviews,
  getPreviewFrameworks,
  getPreviewFrameworksSync,
  getPreviewIdFromDir,
  PreviewDataSchema,
  previewLoader,
  resolvePreviewFrameworks,
  resolvePreviewRoots,
} from "./preview-discovery.ts";

const dirs: string[] = [];

afterEach(async () => {
  for (const dir of dirs.splice(0)) {
    await fs.rm(dir, { force: true, recursive: true });
  }
});

async function createDir() {
  const dir = await fs.mkdtemp(join(os.tmpdir(), "ariakit-preview-"));
  dirs.push(dir);
  return dir;
}

async function writeFile(file: string, content = "") {
  await fs.mkdir(dirname(file), { recursive: true });
  await fs.writeFile(file, content);
}

type WatchCallback = (file: string) => void | Promise<void>;

class TestWatcher {
  add = vi.fn();

  callbacks = new Map<string, WatchCallback[]>();

  on(event: string, callback: WatchCallback) {
    const callbacks = this.callbacks.get(event) ?? [];
    callbacks.push(callback);
    this.callbacks.set(event, callbacks);
    return this;
  }

  async emit(event: string, file: string) {
    const callbacks = this.callbacks.get(event) ?? [];
    for (const callback of callbacks) {
      await callback(file);
    }
  }
}

interface PreviewStoreEntry {
  id: string;
  data: Record<string, unknown>;
  digest?: string;
}

function getPreviewStoreContext(dir: string) {
  const entries = new Map<string, PreviewStoreEntry>();
  const watcher = new TestWatcher();
  const store = {
    clear: vi.fn(() => {
      entries.clear();
    }),
    delete: vi.fn((id: string) => {
      entries.delete(id);
    }),
    keys: vi.fn(() => [...entries.keys()]),
    addModuleImport: vi.fn(),
    // Astro skips an entry whose digest did not change.
    set: vi.fn((entry: PreviewStoreEntry) => {
      const existing = entries.get(entry.id);
      if (existing && existing.digest === entry.digest) return false;
      entries.set(entry.id, entry);
      return true;
    }),
  };
  const context = {
    collection: "previews",
    config: {
      root: new URL(`${dir}/`, "file:"),
      srcDir: new URL(`${dir}/`, "file:"),
    },
    generateDigest(value: Record<string, unknown> | string) {
      return JSON.stringify(value);
    },
    logger: {
      error: vi.fn(),
    },
    parseData: async <TData extends Record<string, unknown>>(options: {
      data: TData;
    }) => {
      const result = await previewLoader.schema.safeParseAsync(options.data);
      if (!result.success) throw result.error;
      return result.data as unknown as TData;
    },
    store,
    watcher,
  } as unknown as LoaderContext;
  return { context, entries, store, watcher };
}

function getRecipesRoot(dir: string) {
  return {
    kind: "recipes",
    dir: join(dir, "recipes"),
    metadataRequired: true,
  };
}

function getSandboxRoot(dir: string) {
  return {
    kind: "sandbox",
    dir: join(dir, "sandbox"),
    metadataRequired: false,
  };
}

test("requires preview metadata for recipes", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));

  const promise = discoverPreviews({
    roots: [getRecipesRoot(dir)],
  });

  await expect(promise).rejects.toThrow("Missing preview.json for menu");
});

test("finds the server file next to preview entry files", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "sandbox/menu/index.react.tsx"));
  await writeFile(join(dir, "sandbox/menu/index.server.ts"));
  await writeFile(join(dir, "sandbox/tabs/index.react.tsx"));
  // A server file without an entry file creates no preview.
  await writeFile(join(dir, "sandbox/draft/index.server.ts"));

  const previews = await discoverPreviews({ roots: [getSandboxRoot(dir)] });

  expect(previews.map((preview) => [preview.id, preview.serverFile])).toEqual([
    ["menu", join(dir, "sandbox/menu/index.server.ts")],
    ["tabs", undefined],
  ]);
});

test("infers frameworks from preview entry files", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/separator/index.solid.tsx"));
  await writeFile(join(dir, "recipes/separator/index.react.tsx"));
  const previewDir = join(dir, "recipes/separator");

  await expect(getPreviewFrameworks(previewDir)).resolves.toEqual([
    "react",
    "solid",
  ]);
  expect(getPreviewFrameworksSync(previewDir)).toEqual(["react", "solid"]);
});

test("returns empty frameworks without preview entry files", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.ts"));
  const previewDir = join(dir, "recipes/menu");

  await expect(getPreviewFrameworks(previewDir)).resolves.toEqual([]);
  expect(getPreviewFrameworksSync(previewDir)).toEqual([]);
});

test("resolves frameworks from metadata before entry files", async () => {
  const dir = await createDir();
  await writeFile(
    join(dir, "recipes/tabs/nextjs/preview.json"),
    JSON.stringify({ title: "Tab", frameworks: ["react"] }),
  );
  await writeFile(join(dir, "recipes/separator/index.solid.tsx"));
  await writeFile(join(dir, "recipes/separator/index.react.tsx"));

  await expect(
    resolvePreviewFrameworks(join(dir, "recipes/tabs/nextjs"), "tabs/nextjs"),
  ).resolves.toEqual(["react"]);
  await expect(
    resolvePreviewFrameworks(join(dir, "recipes/separator"), "separator"),
  ).resolves.toEqual(["react", "solid"]);
});

test("rejects duplicate framework entry files", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(join(dir, "recipes/menu/index.custom.react.tsx"));
  const previewDir = join(dir, "recipes/menu");

  await expect(getPreviewFrameworks(previewDir)).rejects.toThrow(
    `Duplicate react preview in ${previewDir}`,
  );
  expect(() => getPreviewFrameworksSync(previewDir)).toThrow(
    `Duplicate react preview in ${previewDir}`,
  );
});

test("rejects framework metadata without matching entry files", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ frameworks: ["react", "solid"], title: "Menu" }),
  );

  const promise = discoverPreviews({
    roots: [getRecipesRoot(dir)],
  });

  await expect(promise).rejects.toThrow(
    'Preview "menu" declares "solid" without an index.solid entry file',
  );
});

test("supports configured preview roots", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "fixtures/menu/index.react.tsx"));
  await writeFile(
    join(dir, "fixtures/menu/preview.json"),
    JSON.stringify({ title: "Menu" }),
  );

  const previews = await discoverPreviews({
    roots: [
      {
        kind: "recipes",
        dir: join(dir, "fixtures"),
        metadataRequired: true,
      },
    ],
  });

  expect(previews).toMatchObject([
    {
      frameworks: ["react"],
      id: "menu",
      source: "recipes",
      title: "Menu",
    },
  ]);
});

test("requires title metadata for recipes", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(join(dir, "recipes/menu/preview.json"), "{}");

  const promise = discoverPreviews({
    roots: [getRecipesRoot(dir)],
  });

  await expect(promise).rejects.toThrow("Missing title metadata for menu");
});

test("requires title metadata for metadata-only recipes", async () => {
  const dir = await createDir();
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ frameworks: ["react"] }),
  );

  const promise = discoverPreviews({
    roots: [getRecipesRoot(dir)],
  });

  await expect(promise).rejects.toThrow("Missing title metadata for menu");
});

test("requires description metadata when the root requires it", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ title: "Menu" }),
  );
  const root = { ...getRecipesRoot(dir), descriptionRequired: true };

  const promise = discoverPreviews({ roots: [root] });

  await expect(promise).rejects.toThrow(
    "Missing description metadata for menu",
  );
});

test("requires description metadata for metadata-only previews", async () => {
  const dir = await createDir();
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ title: "Menu", frameworks: ["react"] }),
  );
  const root = { ...getRecipesRoot(dir), descriptionRequired: true };

  const promise = discoverPreviews({ roots: [root] });

  await expect(promise).rejects.toThrow(
    "Missing description metadata for menu",
  );
});

test("supports description metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ title: "Menu", description: "A menu button." }),
  );
  const root = { ...getRecipesRoot(dir), descriptionRequired: true };

  const previews = await discoverPreviews({ roots: [root] });

  expect(previews).toMatchObject([
    { id: "menu", metadata: { description: "A menu button." } },
  ]);
});

test("rejects invalid description metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ title: "Menu", description: ["A menu button."] }),
  );

  const promise = discoverPreviews({ roots: [getRecipesRoot(dir)] });

  await expect(promise).rejects.toThrow(
    "Invalid description metadata for menu",
  );
});

test("rejects a file that is not valid JSON, and names it", async () => {
  const dir = await createDir();
  const file = join(dir, "recipes/menu/preview.json");
  await writeFile(file, `{ "title": "Menu", }`);

  const promise = discoverPreviews({ roots: [getRecipesRoot(dir)] });

  await expect(promise).rejects.toThrow(`Error in ${file}: `);
});

test("rejects unknown preview metadata keys", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ source: "sandbox", title: "Menu" }),
  );

  const promise = discoverPreviews({
    roots: [getRecipesRoot(dir)],
  });

  await expect(promise).rejects.toThrow(
    'Unknown preview metadata key "source" for menu',
  );
});

test("reads what the CLI needs to know about an example", async () => {
  const dir = await createDir();
  const metadata = {
    title: "Menu",
    componentDescription: "Use it for a list of actions.",
    plus: true,
    aliases: ["old-menu"],
  };
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify(metadata),
  );

  const previews = await discoverPreviews({ roots: [getRecipesRoot(dir)] });

  expect(previews).toMatchObject([{ id: "menu", metadata }]);
});

test.each([
  ["componentDescription", ["Use it."]],
  ["plus", "yes"],
  ["aliases", "old-menu"],
  ["aliases", ["old-menu", 1]],
])("rejects %s metadata with the value %j", async (key, value) => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ title: "Menu", [key]: value }),
  );

  const promise = discoverPreviews({ roots: [getRecipesRoot(dir)] });

  await expect(promise).rejects.toThrow(`Invalid ${key} metadata for menu`);
});

test("prefixes preview ids so roots can share folder names", async () => {
  const dir = await createDir();
  for (const root of ["recipes", "docs/components"]) {
    await writeFile(join(dir, root, "skeleton/index.react.tsx"));
    await writeFile(
      join(dir, root, "skeleton/preview.json"),
      JSON.stringify({ title: "Skeleton" }),
    );
  }
  const componentsRoot = {
    kind: "components",
    dir: join(dir, "docs/components"),
    metadataRequired: true,
    idPrefix: "components",
  };
  const roots = [getRecipesRoot(dir), componentsRoot];

  const previews = await discoverPreviews({ roots });

  expect(previews).toMatchObject([
    { id: "components/skeleton", source: "components" },
    { id: "skeleton", source: "recipes" },
  ]);
  const resolvedRoots = resolvePreviewRoots({ roots });
  expect(
    getPreviewIdFromDir(resolvedRoots, join(dir, "docs/components/skeleton")),
  ).toBe("components/skeleton");
  expect(
    getPreviewIdFromDir(resolvedRoots, join(dir, "docs/components")),
  ).toBeUndefined();
});

test("uses sandbox directory name without preview metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "sandbox/menu-4938/index.react.tsx"));

  const previews = await discoverPreviews({
    roots: [getSandboxRoot(dir)],
  });

  expect(previews).toMatchObject([
    {
      frameworks: ["react"],
      id: "menu-4938",
      source: "sandbox",
      title: "menu-4938",
    },
  ]);
});

test("supports sandbox title metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "sandbox/menu/index.react.tsx"));
  await writeFile(
    join(dir, "sandbox/menu/preview.json"),
    JSON.stringify({ title: "Menu" }),
  );

  const previews = await discoverPreviews({
    roots: [getSandboxRoot(dir)],
  });

  expect(previews).toMatchObject([
    {
      frameworks: ["react"],
      id: "menu",
      source: "sandbox",
      title: "Menu",
    },
  ]);
});

test("supports open metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ title: "Menu", open: true }),
  );

  const previews = await discoverPreviews({
    roots: [getRecipesRoot(dir)],
  });

  expect(previews).toMatchObject([{ id: "menu", metadata: { open: true } }]);
});

test("rejects invalid open metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ title: "Menu", open: "true" }),
  );

  const promise = discoverPreviews({ roots: [getRecipesRoot(dir)] });

  await expect(promise).rejects.toThrow("Invalid open metadata for menu");
});

test("supports hover open metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/tooltip/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/tooltip/preview.json"),
    JSON.stringify({ title: "Tooltip", open: "hover" }),
  );

  const previews = await discoverPreviews({
    roots: [getRecipesRoot(dir)],
  });

  expect(previews).toMatchObject([
    { id: "tooltip", metadata: { open: "hover" } },
  ]);
});

test("supports width metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/tabs/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/tabs/preview.json"),
    JSON.stringify({ title: "Tabs", width: "28.5rem" }),
  );

  const previews = await discoverPreviews({
    roots: [getRecipesRoot(dir)],
  });

  expect(previews).toMatchObject([
    { id: "tabs", metadata: { width: "28.5rem" } },
  ]);
});

test.each([28, "28", "448px", "wide"])(
  "rejects the width %j, which is not in rem",
  async (width) => {
    const dir = await createDir();
    await writeFile(join(dir, "recipes/tabs/index.react.tsx"));
    await writeFile(
      join(dir, "recipes/tabs/preview.json"),
      JSON.stringify({ title: "Tabs", width }),
    );

    const promise = discoverPreviews({ roots: [getRecipesRoot(dir)] });

    await expect(promise).rejects.toThrow("Invalid width metadata for tabs");
  },
);

test("supports minHeight metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/tabs/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/tabs/preview.json"),
    JSON.stringify({ title: "Tabs", minHeight: "20rem" }),
  );

  const previews = await discoverPreviews({
    roots: [getRecipesRoot(dir)],
  });

  expect(previews).toMatchObject([
    { id: "tabs", metadata: { minHeight: "20rem" } },
  ]);
});

test("rejects invalid minHeight metadata", async () => {
  const dir = await createDir();
  await writeFile(join(dir, "recipes/tabs/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/tabs/preview.json"),
    JSON.stringify({ title: "Tabs", minHeight: 20 }),
  );

  const promise = discoverPreviews({ roots: [getRecipesRoot(dir)] });

  await expect(promise).rejects.toThrow("Invalid minHeight metadata for tabs");
});

test("supports metadata-only sandbox previews", async () => {
  const dir = await createDir();
  await writeFile(
    join(dir, "sandbox/counter-nextjs/preview.json"),
    JSON.stringify({ frameworks: ["react"] }),
  );

  const previews = await discoverPreviews({
    roots: [getSandboxRoot(dir)],
  });

  expect(previews).toMatchObject([
    {
      entryFiles: {},
      frameworks: ["react"],
      id: "counter-nextjs",
      source: "sandbox",
      title: "counter-nextjs",
    },
  ]);
});

test("preview loader defines generated data schema", () => {
  expect(previewLoader.schema).toBe(PreviewDataSchema);
});

test("preview loader reloads watched metadata changes", async () => {
  const dir = await createDir();
  const loader = previewLoader({
    roots: [getRecipesRoot(dir)],
  });
  const { context, entries, watcher } = getPreviewStoreContext(dir);
  const metadataFile = join(dir, "recipes/menu/preview.json");
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(metadataFile, JSON.stringify({ title: "Menu" }));

  await loader.load(context);

  expect(entries.get("menu")?.data.title).toBe("Menu");
  await writeFile(metadataFile, JSON.stringify({ title: "Menu 2" }));
  await watcher.emit("change", metadataFile);

  expect(entries.get("menu")?.data.title).toBe("Menu 2");
});

test("preview loader does not clear the store on entry file edits", async () => {
  const dir = await createDir();
  const loader = previewLoader({
    roots: [getRecipesRoot(dir)],
  });
  const { context, entries, store, watcher } = getPreviewStoreContext(dir);
  const entryFile = join(dir, "recipes/menu/index.react.tsx");
  await writeFile(entryFile);
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ title: "Menu" }),
  );

  await loader.load(context);
  await writeFile(entryFile, "export default function Example() {}");
  await watcher.emit("change", entryFile);

  expect(store.clear).not.toHaveBeenCalled();
  expect(store.delete).not.toHaveBeenCalled();
  expect(entries.has("menu")).toBe(true);
});

test("preview loader stores description metadata", async () => {
  const dir = await createDir();
  const loader = previewLoader({
    roots: [getRecipesRoot(dir)],
  });
  const { context, entries } = getPreviewStoreContext(dir);
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await writeFile(
    join(dir, "recipes/menu/preview.json"),
    JSON.stringify({ title: "Menu", description: "A menu button." }),
  );

  await loader.load(context);

  expect(entries.get("menu")?.data.description).toBe("A menu button.");
});

test("preview loader has no entry for a folder with only the texts of a component", async () => {
  const dir = await createDir();
  const loader = previewLoader({
    roots: [{ ...getRecipesRoot(dir), descriptionRequired: true }],
  });
  const { context, entries, watcher } = getPreviewStoreContext(dir);
  const metadata = { title: "Menu", componentDescription: "Use it." };
  const metadataFile = join(dir, "recipes/menu/preview.json");
  await writeFile(metadataFile, JSON.stringify(metadata));

  await loader.load(context);
  await watcher.emit("change", metadataFile);

  expect(entries.size).toBe(0);
  // With an example, the page does not get the text of the component.
  await writeFile(
    metadataFile,
    JSON.stringify({ ...metadata, description: "A menu button." }),
  );
  await writeFile(join(dir, "recipes/menu/index.react.tsx"));
  await watcher.emit("change", metadataFile);

  expect(entries.get("menu")?.data).toMatchObject({
    description: "A menu button.",
  });
  expect(entries.get("menu")?.data).not.toHaveProperty("componentDescription");
});

test("preview loader reloads watched entry file changes", async () => {
  const dir = await createDir();
  const loader = previewLoader({
    roots: [getRecipesRoot(dir)],
  });
  const { context, entries, watcher } = getPreviewStoreContext(dir);
  const metadataFile = join(dir, "recipes/menu/preview.json");
  const reactEntryFile = join(dir, "recipes/menu/index.react.tsx");
  const solidEntryFile = join(dir, "recipes/menu/index.solid.tsx");
  await writeFile(reactEntryFile);
  await writeFile(metadataFile, JSON.stringify({ title: "Menu" }));

  await loader.load(context);

  expect(entries.get("menu")?.data.frameworks).toEqual(["react"]);
  await writeFile(solidEntryFile);
  await watcher.emit("add", solidEntryFile);

  expect(entries.get("menu")?.data.frameworks).toEqual(["react", "solid"]);
  await fs.rm(solidEntryFile);
  await watcher.emit("unlink", solidEntryFile);

  expect(entries.get("menu")?.data.frameworks).toEqual(["react"]);
  await fs.rm(reactEntryFile);
  await watcher.emit("unlink", reactEntryFile);

  expect(entries.has("menu")).toBe(false);
});

test("a Plus example can only have React", async () => {
  const dir = await createDir();
  await writeFile(
    join(dir, "recipes/steps/preview.json"),
    JSON.stringify({ title: "Steps", plus: true }),
  );
  await writeFile(join(dir, "recipes/steps/index.solid.tsx"));
  await expect(
    discoverPreviews({
      srcDir: dir,
      roots: [{ kind: "recipes", dir: "recipes", metadataRequired: true }],
    }),
  ).rejects.toThrow("the saved versions have only React");
});
