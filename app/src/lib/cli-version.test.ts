/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { FileId, Manifest } from "ariakit/protocol";
import { beforeAll, describe, expect, onTestFinished, test, vi } from "vitest";
import type { GoneEntry } from "./cli-version-gone.ts";
import { buildVersion, VersionFileSet } from "./cli-version.ts";
import type { Version } from "./cli-version.ts";
import { getSimilar } from "./program-names.ts";

const rootDir = resolve(import.meta.dirname, "../../..");
const version = "2027-01-14";
const commit = "0".repeat(40);

/** The files and all files that they import. */
function followImports(manifest: Manifest, ids: FileId[]) {
  const found = new Set(ids);
  // A set also visits what the loop adds.
  for (const id of found) {
    const { imports = {} } = manifest.files[id] ?? {};
    Object.values(imports).forEach((target) => found.add(target));
  }
  return [...found].sort();
}

function getHash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

/** The checks that a program needs to be true for each version. */
function expectComplete({ manifest, files, docs, plus }: Version) {
  const { items, styleOrder, packages, groups } = manifest;
  const texts = Object.assign({}, files, ...Object.values(plus));
  expect(Object.keys(texts).sort()).toEqual(Object.keys(manifest.files));
  expect(Object.keys(docs)).toEqual(Object.keys(items));
  for (const [id, info] of Object.entries(manifest.files)) {
    const text: string = texts[id];
    expect(info.hash, id).toBe(getHash(text));
    expect(id in files, id).toBe(info.license === "MIT");
    for (const [path, target] of Object.entries(info.imports)) {
      expect(text, id).toContain(`"${path}"`);
      expect(manifest.files, id).toHaveProperty([target]);
    }
    const names = [...(info.packages ?? []), ...(info.devPackages ?? [])];
    for (const name of names) {
      expect(packages[name], id).toMatch(/^\^\d/);
    }
    for (const style of info.styles ?? []) {
      expect(styleOrder, id).toContain(style);
    }
  }
  const styles = Object.keys(texts).filter((id) => id.endsWith(".css"));
  expect(styleOrder.toSorted()).toEqual(styles.sort());
  for (const [name, item] of Object.entries(items)) {
    expect(groups, name).toHaveProperty([item.group]);
    expect(item.own[0], name).toBe(item.entry);
    expect(item.files, name).toEqual(followImports(manifest, item.own));
  }
}

describe("the version of this repository", () => {
  let result: Version;

  beforeAll(async () => {
    result = await buildVersion({ version, commit, source: rootDir });
  }, 120_000);

  test("is complete", () => {
    expectComplete(result);
    expect(result.manifest).toMatchObject({ format: 1, version, commit });
    expect(result.plus).toEqual({});
  });

  test("has all React examples and all components", () => {
    const names = Object.keys(result.manifest.items);
    const getNames = (pattern: string, cwd: string, prefix = "") =>
      fs
        .globSync(pattern, { cwd: join(rootDir, cwd) })
        .map((path) => prefix + dirname(path).replaceAll("\\", "/"));
    const examples = [
      ...getNames("**/index.react.tsx", "app/src/recipes"),
      ...getNames(
        "**/index.react.tsx",
        "app/src/docs/components",
        "components/",
      ),
      "tabs/nextjs",
    ];
    const components = fs
      .readdirSync(join(rootDir, "packages/ariakit-ui/src/components"))
      .flatMap((file) =>
        file.endsWith(".ariakit.react.tsx") ? `ui/${file.split(".")[0]}` : [],
      );
    expect(components.length).toBeGreaterThan(40);
    expect(names).toEqual([...examples, ...components].sort());
  });

  test("finds each item by its keywords", () => {
    const { items } = result.manifest;
    const names = Object.keys(items);
    for (const [name, { keywords = [] }] of Object.entries(items)) {
      for (const word of keywords) {
        expect(getSimilar(names, [word], items), word).toContain(name);
        // With an item of this name, nobody needs the word.
        expect(names, name).not.toContain(word);
        expect(names, name).not.toContain(`ui/${word}`);
      }
    }
  });

  test.each([
    ["accordion", ["ui/disclosure", "navigation/accordion-sections"]],
    ["dropdown", ["ui/combobox", "ui/popover"]],
    ["modal", ["dialog", "ui/dialog"]],
    ["popup", ["ui/popover", "ui/dialog"]],
    ["sidebar", ["app-shell", "ui/shell", "ui/nav"]],
  ])("leads from %s to the best names first", (word, targets) => {
    const { items } = result.manifest;
    expect(getSimilar(Object.keys(items), [word], items)).toEqual(targets);
  });

  test("has the CSS files in the order of the site", () => {
    const css = fs.readFileSync(
      join(rootDir, "app/src/styles/base.css"),
      "utf8",
    );
    const { styleOrder } = result.manifest;
    expect(styleOrder[0]).toBe("styles/ui.css");
    const places = styleOrder.map((id) =>
      css.indexOf(`@import "@ariakit/ui/${id}";`),
    );
    expect(Math.min(...places)).toBeGreaterThan(-1);
    expect(places).toEqual(places.toSorted((a, b) => a - b));
    expect(css.split('@import "@ariakit/ui/styles/')).toHaveLength(
      styleOrder.length + 1,
    );
  });

  test("names nothing that only this repository has", () => {
    const texts = Object.entries({ ...result.files, ...result.docs });
    for (const [name, text] of texts) {
      expect(text, name).not.toContain("@ariakit/ui/");
      expect(text, name).not.toContain(".ariakit.react");
      expect(text, name).not.toContain(rootDir);
      expect(text, name).not.toMatch(/^\s*["']use client["']/m);
    }
  });

  test("says how to use the examples with a server file", () => {
    const items = Object.entries(result.manifest.items);
    const names = items.flatMap(([name, { own }]) =>
      own.some((id) => id.endsWith(".server.ts")) ? name : [],
    );
    expect(names).toHaveLength(13);
    for (const name of names) {
      const { note, readOnly } = result.manifest.items[name] ?? {};
      if (name === "code-block/files-loaded-on-tab-change") {
        expect(note, name).toBeUndefined();
        expect(readOnly, name).toBeTruthy();
        // Our file has no line for the client, but it calls a hook.
        const file = result.manifest.files[`examples/${name}.tsx`];
        expect(file?.client).toBe(true);
        continue;
      }
      expect(
        result.manifest.files[`examples/${name}.server.ts`]?.exports,
        name,
      ).toContain("load");
      expect(note?.any, name).toContain("load()");
      expect(note?.next, name).toContain('"use cache"');
      expect(readOnly, name).toBeUndefined();
    }
    const nextjs = result.manifest.items["tabs/nextjs"];
    expect(nextjs?.entry).toBe("examples/tabs/nextjs/layout.tsx");
    expect(nextjs?.readOnly).toBeTruthy();
    // Its pages are for the server, and only one file is for the client.
    const client = nextjs?.own.filter(
      (id) => result.manifest.files[id]?.client,
    );
    expect(client).toEqual(["examples/tabs/nextjs/mail-tabs.tsx"]);
  });

  test("has docs for each component with its exports and variants", () => {
    const { items, files } = result.manifest;
    for (const [name, { type, entry }] of Object.entries(items)) {
      if (type !== "component") continue;
      for (const exported of files[entry]?.exports ?? []) {
        if (exported.endsWith("Props")) continue;
        const pattern = new RegExp(`^(?:## |export type )${exported}\\b`, "m");
        expect(result.docs[name], name).toMatch(pattern);
      }
    }
    const docs = result.docs["ui/button"];
    expect(docs).toContain("Takes the props of `Button` from `@ariakit/react`");
    expect(docs).toContain("- `bar` (`boolean | React.ReactElement | Button");
    expect(docs).toMatch(/^- `\$kind` \(`".+\): [A-Z]/m);
    expect(docs).toMatch(/^Shared variants: .*the ones of `ui\/layer`/m);
    expect(docs).toMatch(/^### `focus`\n\n- `\$focus` \(`/m);
    expect(docs).toMatch(/^- `toggle-button`: Use it /m);
  });

  test("has docs that a person can read without our source", () => {
    for (const [name, text] of Object.entries(result.docs)) {
      // Such as the type of a variant that the component turns off.
      expect(text, name).not.toContain("(``)");
      expect(text, name).not.toMatch(/^export type \w+ = .*\btypeof\b/m);
    }
    // The docs of `ui/slot-frame` have this variant.
    expect(result.docs["ui/button"]).not.toMatch(/^### `slot-frame`/m);
    // The docs of `ui/list` do not have this one.
    expect(result.docs["ui/nav"]).toMatch(/^### `list`\n\n- `\$checked` \(/m);
  });
});

const linkedPackages = [
  "@ariakit/tailwind",
  "@types/react",
  "@types/react-dom",
  "react",
  "react-dom",
];
const packageJson = JSON.stringify({ type: "module", exports: {} });
const previews: Record<string, object> = {
  "recipes/card": {
    title: "Card",
    description: "A card. Use it for Next.js pages. $size sets its size.",
  },
  "recipes/card/two-files": {
    title: "Two Files",
    description: "A card with a helper. Use it for more.",
    keywords: ["pair"],
    aliases: ["card/old-name"],
  },
  "recipes/card/paid": {
    title: "Paid",
    description: "A made-up Plus example. Use it in this test.",
    plus: true,
  },
  "docs/components/card": {
    title: "Card",
    description: "The page of the card. Use it to read about it.",
  },
};

const cardMetadata = "packages/ariakit-ui/src/components/card.json";

/** A small repository with one component, `card`, and one style, `edge`. */
const repository: Record<string, string> = {
  "package.json": packageJson,
  "app/package.json": packageJson,
  "app/src/styles/base.css": `@import "tailwindcss";
@import "@ariakit/ui/styles/ui.css";
@import "@ariakit/ui/styles/card.css";
`,
  "app/src/recipes/card/index.mdx": `---
title: Card
---

## Overview

Import it from \`@ariakit/ui/components/card.ariakit.react\`.
`,
  "app/src/docs/components/card/index.mdx": `---
title: Card
---

The page.
`,
  "app/src/recipes/card/index.react.tsx": `import { Card } from "@ariakit/ui/components/card.ariakit.react";

export default function Example() {
  return <Card />;
}
`,
  "app/src/recipes/card/two-files/index.react.tsx": `"use client";
import { Card } from "@ariakit/ui/components/card.ariakit.react";
import { label } from "../label.ts";

export default function Example() {
  return <Card>{label}</Card>;
}
`,
  "app/src/recipes/card/label.ts": `export const label = "Two";\n`,
  "app/src/recipes/card/paid/index.react.tsx": `import { Card } from "@ariakit/ui/components/card.ariakit.react";
import { label } from "../label.ts";
import { useSecret } from "./use-secret.ts";

export default function Example() {
  return <Card>{label + useSecret()}</Card>;
}
`,
  "app/src/recipes/card/paid/use-secret.ts": `import { useState } from "react";

export function useSecret() {
  return useState("secret")[0];
}
`,
  "app/src/docs/components/card/index.react.tsx": `import { Card } from "@ariakit/ui/components/card.ariakit.react";

export default function Example() {
  return <Card />;
}
`,
  "packages/ariakit-ui/package.json": JSON.stringify({
    name: "@ariakit/ui",
    type: "module",
    exports: {
      "./components/*": "./src/components/*.tsx",
      "./styles/*.css": "./src/styles/*.css",
      "./styles/*": "./src/styles/*.ts",
    },
  }),
  "packages/ariakit-ui/tsconfig.react.json": JSON.stringify({
    compilerOptions: {
      jsx: "react-jsx",
      module: "nodenext",
      allowImportingTsExtensions: true,
      noEmit: true,
      strict: true,
    },
    include: ["src"],
  }),
  [cardMetadata]: JSON.stringify({
    title: "Card",
    description: "Use it for a box.",
    keywords: ["panel", "box"],
  }),
  "packages/ariakit-ui/src/components/card.ariakit.react.tsx": `import type { ComponentProps } from "react";
import { cardClass } from "../styles/card.ts";

export interface CardProps extends ComponentProps<"div"> {
  /**
   * The tone of the card.
   * @default "calm"
   */
  tone?: "calm" | "loud";
}

/**
 * Renders a card. The text can be on more
 * than one line.
 *
 * It can also have paragraphs.
 * @example
 * <Card tone="loud">
 *   Text
 * </Card>
 */
export function Card({ tone, ...props }: CardProps) {
  return <div {...props} className={cardClass} data-tone={tone} />;
}
`,
  "packages/ariakit-ui/src/styles/card.ts": `import { edgeClass } from "./edge.ts";

export const cardClass = \`ui-card \${edgeClass}\`;
`,
  "packages/ariakit-ui/src/styles/edge.ts": `export const edgeClass = "ui-edge";\n`,
  "packages/ariakit-ui/src/styles/ui.css": `@import "@ariakit/tailwind";\n`,
  "packages/ariakit-ui/src/styles/card.css": `/* The CSS of card.ts. */\n@utility ui-card {\n  color: red;\n}\n`,
};

interface CreateRepositoryParams {
  /** Files to change or, with null, to leave out. */
  files?: Record<string, string | null>;
  previews?: Record<string, object>;
  /** The folder in the temporary folder. */
  dir?: string;
}

/** Writes the small repository into a temporary folder. */
function createRepository({
  files,
  previews: previewChanges,
  dir = "repository",
}: CreateRepositoryParams = {}) {
  const base = fs.mkdtempSync(join(tmpdir(), "cli-version-"));
  onTestFinished(() => fs.rmSync(base, { recursive: true, force: true }));
  const source = join(base, dir);
  const all: Record<string, string | null> = { ...repository, ...files };
  const allPreviews = { ...previews, ...previewChanges };
  for (const [path, preview] of Object.entries(allPreviews)) {
    all[`app/src/${path}/preview.json`] = JSON.stringify(preview);
  }
  for (const [path, text] of Object.entries(all)) {
    if (text == null) continue;
    const file = join(source, path);
    fs.mkdirSync(dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  const link = (from: string, to: string) => {
    fs.mkdirSync(dirname(to), { recursive: true });
    // Windows needs no special right for a junction.
    fs.symlinkSync(from, to, "junction");
  };
  for (const name of linkedPackages) {
    const from = join(rootDir, "app/node_modules", name);
    link(from, join(source, "node_modules", name));
  }
  link(
    join(source, "packages/ariakit-ui"),
    join(source, "node_modules/@ariakit/ui"),
  );
  return source;
}

interface BuildParams extends CreateRepositoryParams {
  previous?: Manifest;
  gone?: GoneEntry[];
}

function build({ previous, gone, ...params }: BuildParams = {}) {
  const source = createRepository(params);
  return buildVersion({ version, commit, source, previous, gone });
}

const card = "packages/ariakit-ui/src/components/card.ariakit.react.tsx";
const example = "app/src/recipes/card/index.react.tsx";

describe("a small repository", () => {
  test("gets the names, the imports, and the facts of the contract", async () => {
    const result = await build();
    expectComplete(result);
    const { manifest, files, docs } = result;
    expect(Object.keys(manifest.files)).toEqual([
      "components/card.styles.ts",
      "components/card.tsx",
      "components/edge.ts",
      "examples/card.tsx",
      "examples/card/label.ts",
      "examples/card/paid.tsx",
      "examples/card/paid/use-secret.ts",
      "examples/card/two-files.tsx",
      "examples/components/card.tsx",
      "styles/card.css",
      "styles/ui.css",
    ]);
    expect(manifest.items["ui/card"]).toEqual({
      type: "component",
      title: "Card",
      group: "ui",
      use: "Use it for a box.",
      keywords: ["panel", "box"],
      url: "/react/components/card/",
      entry: "components/card.tsx",
      own: ["components/card.tsx", "components/card.styles.ts"],
      files: [
        "components/card.styles.ts",
        "components/card.tsx",
        "components/edge.ts",
      ],
    });
    expect(manifest.items.card).toMatchObject({
      use: "Use it for Next.js pages.",
      url: "/react/recipes/card/",
    });
    expect(manifest.items.card).not.toHaveProperty("keywords");
    expect(manifest.items["card/two-files"]?.keywords).toEqual(["pair"]);
    expect(manifest.groups).toEqual({
      card: { title: "Card" },
      components: { title: "Component pages" },
      ui: { title: "Components" },
    });
    expect(manifest.files["components/card.styles.ts"]).toMatchObject({
      imports: { "./edge.ts": "components/edge.ts" },
      styles: ["styles/ui.css", "styles/card.css"],
      exports: ["cardClass"],
    });
    expect(manifest.files["components/edge.ts"]?.styles).toEqual([
      "styles/ui.css",
    ]);
    expect(Object.keys(manifest.packages)).toEqual(["@ariakit/tailwind"]);
    expect(files["examples/card/two-files.tsx"]).toBe(
      `import { Card } from "../../components/card.tsx";
import { label } from "./label.ts";

export default function Example() {
  return <Card>{label}</Card>;
}
`,
    );
    expect(files["styles/card.css"]).toContain("The CSS of card.styles.ts.");
    expect(docs).toMatchInlineSnapshot(`
      {
        "card": "# Card

      A card. Use it for Next.js pages. $size sets its size.

      ## Overview

      Import it from \`@/components/ui/card\`.
      ",
        "card/paid": "# Paid

      A made-up Plus example. Use it in this test.

      Read the docs of \`card\` first. They explain the parts that this example uses.
      ",
        "card/two-files": "# Two Files

      A card with a helper. Use it for more.

      Read the docs of \`card\` first. They explain the parts that this example uses.
      ",
        "components/card": "# Card

      The page of the card. Use it to read about it.

      The page.
      ",
        "ui/card": "# Card

      Use it for a box.

      ## Card

      Renders a card. The text can be on more than one line.

      It can also have paragraphs.

      \`\`\`tsx
      <Card tone="loud">
        Text
      </Card>
      \`\`\`

      Takes the props of \`<div>\`.

      - \`tone\` (\`"calm" | "loud"\`): The tone of the card. Default: \`"calm"\`.

      ## Examples

      - \`card\`: Use it for Next.js pages.
      - \`card/paid\`: Use it in this test.
      - \`card/two-files\`: Use it for more.
      - \`components/card\`: Use it to read about it.
      ",
      }
    `);
  });

  test("marks the files that need the line for the client", async () => {
    const { manifest } = await build({
      files: {
        "app/src/recipes/card/index.server.ts": `import { useState } from "react";

export function load() {
  return { useState: String(useState) };
}
`,
      },
    });
    const files = Object.entries(manifest.files);
    const client = files.flatMap(([id, info]) => (info.client ? id : []));
    expect(client).toEqual([
      "components/card.tsx",
      "examples/card.tsx",
      "examples/card/paid.tsx",
      // It calls a hook.
      "examples/card/paid/use-secret.ts",
      "examples/card/two-files.tsx",
      "examples/components/card.tsx",
    ]);
  });

  test("keeps the own files of a Plus example apart", async () => {
    const { manifest, files, plus } = await build();
    expect(Object.keys(plus)).toEqual(["card/paid"]);
    expect(Object.keys(plus["card/paid"] ?? {})).toEqual([
      "examples/card/paid.tsx",
      "examples/card/paid/use-secret.ts",
    ]);
    expect(JSON.stringify(files)).not.toContain("secret");
    expect(manifest.items["card/paid"]?.plus).toBe(true);
    // A free example has this file too.
    expect(manifest.items["card/paid"]?.own).toContain(
      "examples/card/label.ts",
    );
    expect(manifest.files["examples/card/label.ts"]?.license).toBe("MIT");
    expect(manifest.files["examples/card/paid.tsx"]?.license).toBe(
      "Ariakit Plus",
    );
  });

  test("gives the same result in another folder", async () => {
    const first = await build();
    const second = await build({ dir: "a/deeper/folder" });
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));

    // Such as `/tmp` on macOS.
    const source = createRepository();
    const link = join(dirname(source), "link");
    fs.symlinkSync(source, link, "junction");
    const third = await buildVersion({ version, commit, source: link });
    expect(JSON.stringify(third)).toBe(JSON.stringify(first));
  });

  test("gives the same result on another computer", async () => {
    const first = await build();
    // Git can write these line ends on Windows.
    const files = Object.entries(repository).map(([path, text]) => [
      path,
      text.replaceAll("\n", "\r\n"),
    ]);
    // Each language has its own order of the names.
    using compare = vi
      .spyOn(String.prototype, "localeCompare")
      .mockImplementation(function (this: string, other) {
        return this < other ? 1 : -1;
      });
    const second = await build({ files: Object.fromEntries(files) });
    expect(compare).toHaveBeenCalled();
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });

  test("names the first example of a recipe and of a component page", async () => {
    const { docs } = await build({
      files: {
        "app/src/docs/components/card/small/index.react.tsx":
          repository["app/src/docs/components/card/index.react.tsx"] ?? "",
      },
      previews: {
        "docs/components/card/small": {
          title: "Small Card",
          description: "A small card. Use it for less.",
        },
      },
    });
    expect(docs["card/two-files"]).toContain("Read the docs of `card` first.");
    expect(docs["components/card/small"]).toContain(
      "Read the docs of `components/card` first.",
    );
    expect(docs["components/card"]).not.toContain("Read the docs of");
  });

  test("writes types without the values that a person does not have", async () => {
    const types = `const sizes = { small: 1, large: 2 };
export type CardSize = keyof typeof sizes;
export type CardConfig = { size: keyof typeof sizes };
`;
    const { docs } = await build({
      files: { [card]: `${repository[card]}${types}` },
    });
    expect(docs["ui/card"]).toContain(
      `export type CardSize = "small" | "large";
export type CardConfig = { size: keyof typeof sizes };`,
    );
  });

  test("writes the content of a type that the docs do not have", async () => {
    const types = `const sizes = { small: 1, large: 2 };
type CardGap = "none" | CardSize;
export type CardSize = "small" | "large";
`;
    const { docs } = await build({
      files: {
        "packages/ariakit-ui/src/utils/edges.ts": `export type Edge = "top" | "end";\n`,
        [card]: `import type { Edge } from "../utils/edges.ts";\n${repository[
          card
        ]?.replace(
          `"calm" | "loud";`,
          `"calm" | "loud";
  size?: CardSize;
  gap?: CardGap;
  rowGap?: Exclude<CardGap, "none">;
  inset?: CardGap | ({ top: number } & { end: number });
  edge?: Edge;
  minSize?: keyof typeof sizes;`,
        )}${types}`,
      },
    });
    const props = docs["ui/card"]?.match(/^- `.*`\)/gm);
    expect(props).toEqual([
      '- `tone` (`"calm" | "loud"`)',
      "- `size` (`CardSize`)",
      '- `gap` (`"none" | CardSize`)',
      '- `rowGap` (`"small" | "large"`)',
      '- `inset` (`"small" | "large" | "none" | { top: number; } & { end: number; }`)',
      '- `edge` (`"top" | "end"`)',
      '- `minSize` (`"small" | "large"`)',
    ]);
  });

  test("names our files as a project has them", async () => {
    const page = (text: string) => `---\ntitle: Card\n---\n\n${text}\n`;
    const { docs } = await build({
      files: {
        "app/src/recipes/card/index.mdx": page(
          "`@ariakit/ui/styles/card`, `@ariakit/ui/styles/card.css`, and `@ariakit/ui/styles/edge`",
        ),
      },
    });
    expect(docs.card).toContain(
      "`@/components/ui/card.styles`, `@/components/ui/card.css`, and `@/components/ui/edge`",
    );
  });

  test("keeps the old names of an example", async () => {
    const { manifest } = await build();
    expect(manifest.items["card/two-files"]?.aliases).toEqual([
      "card/old-name",
    ]);
    const preview = previews["recipes/card/two-files"];
    await expect(
      build({
        previews: {
          "recipes/card/two-files": { ...preview, aliases: ["card/paid"] },
        },
      }),
    ).rejects.toThrow("The alias card/paid of card/two-files is taken");
  });
});

describe("stops for", () => {
  test.each<[string, CreateRepositoryParams, string]>([
    [
      "an import of a missing file",
      { files: { [example]: `import "./missing.ts";\n` } },
      "missing.ts",
    ],
    [
      // The site shows this file in another place than the import says.
      "an import that leads nowhere",
      {
        files: {
          [example]: `import "./two-files/other.ts";\n`,
          "app/src/recipes/card/two-files/other.ts": "export {};\n",
          "app/src/recipes/card/paid/index.react.tsx": `import "../two-files/other.ts";\n`,
        },
      },
      "card/paid/index.react.tsx leads nowhere",
    ],
    [
      "a package that is not installed",
      { files: { [example]: `import "not-installed";\n` } },
      "Cannot find package 'not-installed'",
    ],
    [
      "a package without a version",
      {
        files: {
          [example]: `import "no-version";\n`,
          "node_modules/no-version/package.json": `{ "name": "no-version" }`,
          "node_modules/no-version/index.js": "",
        },
      },
      "The package no-version of examples/card.tsx has no version",
    ],
    [
      "two files of one name in different folders",
      {
        files: {
          "packages/ariakit-ui/src/utils/edge.ts": "export const other = 1;\n",
          "packages/ariakit-ui/src/styles/card.ts": `import { other } from "../utils/edge.ts";
import { edgeClass } from "./edge.ts";

export const cardClass = edgeClass + other;
`,
        },
      },
      "Duplicate filename: edge.ts",
    ],
    [
      "two files of one name with different endings",
      {
        files: {
          "packages/ariakit-ui/src/utils/card.ts": "export const other = 1;\n",
          "packages/ariakit-ui/src/styles/card.ts": `import { other } from "../utils/card.ts";

export const cardClass = \`ui-card \${other}\`;
`,
        },
      },
      "components/card.tsx and utils/card.ts have the same name",
    ],
    [
      "a component without its texts",
      { files: { [cardMetadata]: null } },
      `${cardMetadata} is missing`,
    ],
    [
      "a component whose texts are broken",
      { files: { [cardMetadata]: `{ "title": "Card", }` } },
      `${cardMetadata} is not valid JSON`,
    ],
    [
      "a component without a title",
      {
        files: { [cardMetadata]: `{ "description": "Use it for a box." }` },
      },
      `${cardMetadata} is wrong`,
    ],
    [
      "a component without the sentence",
      {
        files: {
          [cardMetadata]: `{ "title": "Card", "description": "A box." }`,
        },
      },
      `The description in ${cardMetadata} needs one sentence that starts with "Use it"`,
    ],
    [
      "the texts of a component that is gone",
      {
        files: {
          "packages/ariakit-ui/src/components/old.json": `{ "title": "Old", "description": "Use it." }`,
        },
      },
      "packages/ariakit-ui/src/components/old.json has the texts of no component",
    ],
    [
      "an example of Next.js pages without the reason",
      {
        files: {
          "nextjs/app/card/nextjs/page.tsx":
            "export default function Page() {}\n",
        },
        previews: {
          "recipes/card/nextjs": {
            title: "Pages",
            description: "A page. Use it in an app.",
            frameworks: ["react"],
          },
        },
      },
      "card/nextjs is a folder of Next.js pages.",
    ],
    [
      "an example without the sentence",
      {
        previews: {
          "recipes/card": { title: "Card", description: "A card." },
        },
      },
      'The description in app/src/recipes/card/preview.json needs one sentence that starts with "Use it"',
    ],
    [
      "an example with two of these sentences",
      {
        previews: {
          "recipes/card": {
            title: "Card",
            description: "Use it here. Use it there.",
          },
        },
      },
      'The description in app/src/recipes/card/preview.json needs one sentence that starts with "Use it"',
    ],
    [
      "an example of a component page without the sentence",
      {
        previews: { "docs/components/card": { title: "Card" } },
      },
      "The description in app/src/docs/components/card/preview.json needs",
    ],
    [
      "a CSS file that the site does not import",
      {
        files: {
          "app/src/styles/base.css": `@import "@ariakit/ui/styles/ui.css";\n`,
        },
      },
      "app/src/styles/base.css does not import styles/card.css",
    ],
    [
      "an export without names",
      {
        files: {
          [card]: `${repository[card]}export * from "../styles/edge.ts";\n`,
        },
      },
      "components/card.tsx has an export without names",
    ],
    [
      "docs that name the private package",
      {
        files: {
          "app/src/recipes/card/index.mdx": `---
title: Card
---

It is in \`@ariakit/ui\`.
`,
        },
      },
      "The docs of card name the private package @ariakit/ui",
    ],
  ])("%s", async (_name, params, message) => {
    await expect(build(params)).rejects.toThrow(message);
  });

  test("two texts for one file", async () => {
    const files = new VersionFileSet("/repository");
    const id = "/repository/app/src/recipes/card/label.ts";
    const add = (content: string) =>
      files.add({
        files: { "label.ts": { id, content } },
        sources: {},
        dependencies: {},
        devDependencies: {},
      });
    await add("export const a = 1;\n");
    // Another way to write the same text.
    await add("export  const a = 1;\n");
    await expect(add("export const a = 2;\n")).rejects.toThrow(
      `${id} has two texts in one version`,
    );
  });
});

describe("a name that is gone", () => {
  const files = {
    [card]: `${repository[card]}export const cardName = "card";\n`,
  };
  const entry: GoneEntry = {
    file: "components/card.tsx",
    names: ["cardName"],
    hint: "Write the name yourself.",
  };

  test("needs an entry, and an old entry keeps its version", async () => {
    const { manifest: previous } = await build({ files });
    expect(previous.gone).toEqual([]);
    await expect(build({ previous })).rejects.toThrow(
      /These names are gone\..*\n- cardName of components\/card\.tsx$/,
    );
    // Without the last version, nothing can find it.
    await expect(build()).resolves.toBeTruthy();

    const next = await build({ previous, gone: [entry] });
    expect(next.manifest.gone).toEqual([{ ...entry, since: version }]);
    const older = {
      ...next.manifest,
      gone: [{ ...entry, since: "2026-12-01" }],
    };
    const later = await build({ previous: older, gone: [entry] });
    expect(later.manifest.gone).toEqual([{ ...entry, since: "2026-12-01" }]);
    // The last version still had the second name.
    const names = ["cardName", "cardTitle"];
    const last = await build({ previous: older, gone: [{ ...entry, names }] });
    expect(last.manifest.gone).toEqual([
      { ...entry, since: "2026-12-01" },
      { ...entry, names: ["cardTitle"], since: version },
    ]);
    // A project can come from a version before that one.
    await expect(build({ previous: older })).rejects.toThrow(
      "These names are gone.",
    );
  });

  test("is not gone in another file, or in an example", async () => {
    const moved = {
      "packages/ariakit-ui/src/styles/card.ts": `${repository["packages/ariakit-ui/src/styles/card.ts"]}export const cardName = "card";\n`,
      [example]: `${repository[example]}export const exampleName = "card";\n`,
    };
    const { manifest: previous } = await build({
      files: { ...files, [example]: moved[example] },
    });
    const { manifest } = await build({
      files: { ...moved, [example]: repository[example] ?? "" },
      previous,
      gone: [entry],
    });
    expect(manifest.gone).toEqual([]);
  });
});
