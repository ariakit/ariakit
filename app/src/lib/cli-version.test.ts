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
import { basename, dirname, join, resolve } from "node:path";
import type { FileId, Manifest } from "ariakit/protocol";
import { beforeAll, describe, expect, onTestFinished, test, vi } from "vitest";
import { readCode } from "./cli-version-code.ts";
import type { GoneEntry } from "./cli-version-gone.ts";
import { buildVersion, VersionFileSet } from "./cli-version.ts";
import type { Version } from "./cli-version.ts";
import { hasPlusExamples } from "./plus-folder.ts";

const rootDir = resolve(import.meta.dirname, "../../..");
const version = "2027-01-14";
const commit = "0".repeat(40);

function getHash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

/** The checks that a program needs to be true for each version. */
function expectComplete({ manifest, files, docs, plus, ...rest }: Version) {
  const { items, packages, groups } = manifest;
  const { infos, texts, styleOrder } = rest.whole;
  expect(Object.keys(texts)).toEqual(Object.keys(infos));
  expect(Object.keys(docs)).toEqual(Object.keys(items));
  for (const [id, info] of Object.entries(infos)) {
    const text = texts[id as FileId] ?? "";
    for (const [path, target] of Object.entries(info.imports)) {
      // Not `toContain`, which would print a whole file in the log.
      expect(text.includes(`"${path}"`), `${id} ${path}`).toBe(true);
      expect(infos, id).toHaveProperty([target]);
    }
    const names = [...(info.packages ?? []), ...(info.devPackages ?? [])];
    for (const name of names) {
      expect(packages[name], id).toMatch(/^\^\d/);
    }
  }
  const styles = Object.keys(texts).filter((id) => id.endsWith(".css"));
  expect(styleOrder.toSorted()).toEqual(styles.sort());

  // The manifest has the files that a program can ask for or name.
  const ids = new Set<FileId>();
  for (const [name, item] of Object.entries(items)) {
    expect(groups, name).toHaveProperty([item.group]);
    expect(item.own[0], name).toBe(item.entry);
    for (const id of item.own) {
      ids.add(id);
      const { imports = {} } = infos[id] ?? {};
      Object.values(imports).forEach((target) => ids.add(target));
    }
  }
  expect(Object.keys(manifest.files)).toEqual([...ids].sort());
  expect(infos).toMatchObject(manifest.files);
  const examples = Object.assign({}, files, ...Object.values(plus));
  const exampleIds = [...ids].filter((id) => id.startsWith("examples/"));
  expect(Object.keys(examples).sort()).toEqual(exampleIds.sort());
  for (const id of exampleIds) {
    expect(examples[id] === texts[id], id).toBe(true);
    expect(id in files, id).toBe(infos[id]?.license === "MIT");
  }

  // A program knows the parts of the model by these.
  const hashes = Object.entries(rest.models).map(([part, text]) => [
    part,
    getHash(text),
  ]);
  expect(manifest.models).toEqual(Object.fromEntries(hashes));
}

function getExampleNames(dir: string, prefix = "") {
  return fs
    .globSync("**/index.react.tsx", { cwd: join(rootDir, dir) })
    .map((path) => prefix + dirname(path).replaceAll("\\", "/"));
}

function getComponents(dir: string) {
  return fs
    .globSync("components/*.ariakit.react.tsx", { cwd: join(rootDir, dir) })
    .map((file) => `ui/${basename(file).split(".")[0]}`);
}

// A checkout without access has none.
const plusComponents = getComponents("app/src/plus/ui");

describe("the version of this repository", () => {
  let result: Version;

  beforeAll(async () => {
    result = await buildVersion({ version, commit, source: rootDir });
  }, 120_000);

  test("is complete", () => {
    expectComplete(result);
    expect(result.manifest).toMatchObject({ format: 1, version, commit });
    // Only the names, because everybody can read the logs of CI.
    const plusNames = getExampleNames("app/src/plus/recipes");
    expect(Object.keys(result.plus).sort()).toEqual(plusNames.sort());
    expect("plus" in result.models).toBe(plusComponents.length > 0);
    const guides = hasPlusExamples(join(rootDir, "app/src")) ? ["design"] : [];
    expect(Object.keys(result.guides)).toEqual(guides);
  });

  test("has all React examples and all components", () => {
    const names = Object.keys(result.manifest.items);
    const examples = [
      ...getExampleNames("app/src/recipes"),
      // A checkout without access has none.
      ...getExampleNames("app/src/plus/recipes"),
      ...getExampleNames("app/src/docs/components", "components/"),
      "tabs/nextjs",
    ];
    const components = getComponents("packages/ariakit-ui/src");
    expect(components.length).toBeGreaterThan(35);
    expect(names).toEqual(
      [...examples, ...components, ...plusComponents].sort(),
    );
    for (const name of [...components, ...plusComponents]) {
      const isPlus = plusComponents.includes(name) || undefined;
      expect(result.manifest.items[name]?.plus, name).toBe(isPlus);
    }
  });

  test("has the CSS files in the order of the site", () => {
    const css = fs.readFileSync(
      join(rootDir, "app/src/styles/base.css"),
      "utf8",
    );
    const { infos: files, styleOrder } = result.whole;
    expect(styleOrder[0]).toBe("styles/ui.css");
    const freeOrder = styleOrder.filter((id) => files[id]?.license === "MIT");
    const places = freeOrder.map((id) =>
      css.indexOf(`@import "@ariakit/ui/${id}";`),
    );
    expect(Math.min(...places)).toBeGreaterThan(-1);
    expect(places).toEqual(places.toSorted((a, b) => a - b));
    expect(css.split('@import "@ariakit/ui/styles/')).toHaveLength(
      freeOrder.length + 1,
    );
    // The ones with Ariakit Plus come after them.
    expect(styleOrder.slice(0, freeOrder.length)).toEqual(freeOrder);
  });

  test("names nothing that only this repository has", () => {
    const texts = Object.entries({ ...result.whole.texts, ...result.docs });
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
    // All of them need Ariakit Plus.
    expect(names).toHaveLength(
      hasPlusExamples(join(rootDir, "app/src")) ? 13 : 0,
    );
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
    expect(client).toEqual(["examples/tabs/nextjs/file-tabs.tsx"]);
  });

  test("has docs for each component with its exports and variants", () => {
    const { items } = result.manifest;
    for (const [name, { type, plus }] of Object.entries(items)) {
      if (type !== "component") continue;
      const uiDir = plus ? "app/src/plus/ui" : "packages/ariakit-ui/src";
      const dir = join(rootDir, uiDir, "components");
      // The file of a version also has the exports of the style recipe.
      const file = `${name.replace("ui/", "")}.ariakit.react.tsx`;
      const code = fs.readFileSync(join(dir, file), "utf8");
      for (const exported of readCode(file, code).exports) {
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
      // Only the site can show the drawings of a page.
      expect(text, name).not.toMatch(/#app\/|^<\w+ client:/m);
      expect(text, name).not.toMatch(/^<ComponentExample|preview\.astro"/m);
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
const cardPreview = {
  title: "Card",
  description: "A card. Use it for Next.js pages. $size sets its size.",
  componentDescription: "Use it for a box.",
};
const previews: Record<string, object> = {
  "recipes/card": cardPreview,
  "recipes/card/two-files": {
    title: "Two Files",
    description: "A card with a helper. Use it for more.",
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
      "./utils/*": "./src/utils/*.ts",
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

const gauge = "app/src/plus/ui/components/gauge.ariakit.react.tsx";

/** Adds a component that needs Ariakit Plus, and an example with it. */
const gaugeRepository = {
  files: {
    "app/package.json": JSON.stringify({
      type: "module",
      imports: { "#app/*": "./src/*" },
    }),
    "app/src/recipes/card/index.mdx": `---
title: Card
---

See \`#app/plus/ui/components/gauge.ariakit.react.tsx\`.
`,
    "app/src/plus/ui/index.css": `@import "./styles/gauge.css";\n`,
    [gauge]: `import { edgeClass } from "@ariakit/ui/styles/edge";
import { gaugeClass } from "../styles/gauge.ts";
import { getMarks } from "../utils/marks.ts";

export interface GaugeProps {
  /** The speed. */
  speed: number;
}

/** Renders a gauge. */
export function Gauge({ speed }: GaugeProps) {
  return <i className={gaugeClass + edgeClass}>{getMarks(speed)}</i>;
}
`,
    "app/src/plus/ui/styles/gauge.ts": `export const gaugeClass = "ui-gauge";\n`,
    "app/src/plus/ui/styles/gauge.css": `@utility ui-gauge {\n  color: blue;\n}\n`,
    "app/src/plus/ui/utils/marks.ts": `export function getMarks(speed: number) {
  return speed;
}
`,
    "app/src/plus/recipes/card/gauge/index.react.tsx": `import { Gauge } from "#app/plus/ui/components/gauge.ariakit.react.tsx";

export default function Example() {
  return <Gauge speed={1} />;
}
`,
  },
  previews: {
    // Its texts are private too.
    "plus/recipes/gauge": {
      title: "Gauge",
      componentDescription: "Use it for a speed.",
    },
    "plus/recipes/card/gauge": {
      title: "Gauge",
      description: "A card. Use it for speed.",
    },
  },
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

function build({ previous, gone = [], ...params }: BuildParams = {}) {
  const source = createRepository(params);
  return buildVersion({ version, commit, source, previous, gone });
}

const card = "packages/ariakit-ui/src/components/card.ariakit.react.tsx";
const example = "app/src/recipes/card/index.react.tsx";

describe("a small repository", () => {
  test("gets the names, the imports, and the facts of the contract", async () => {
    const result = await build();
    expectComplete(result);
    const { manifest, files, docs, whole } = result;
    expect(Object.keys(whole.texts)).toEqual([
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
      url: "/react/components/card/",
      entry: "components/card.tsx",
      own: ["components/card.tsx"],
    });
    expect(manifest.items.card).toMatchObject({
      use: "Use it for Next.js pages.",
      url: "/react/recipes/card/",
    });
    expect(manifest.groups).toEqual({
      card: { title: "Card" },
      components: { title: "Component pages" },
      ui: { title: "UI components" },
    });
    expect(manifest.files["components/card.tsx"]).toMatchObject({
      imports: { "./edge.ts": "components/edge.ts" },
      exports: ["cardClass", "CardProps", "Card"],
    });
    // The style recipe comes first, because the component uses it.
    expect(whole.texts["components/card.tsx"]).toMatch(
      /^import type \{ ComponentProps \} from "react";\nimport \{ edgeClass \} from "\.\/edge\.ts";\n\nexport const cardClass = [^;]+;\n\nexport interface CardProps /,
    );
    expect(Object.keys(manifest.packages)).toEqual(["@ariakit/tailwind"]);
    expect(files["examples/card/two-files.tsx"]).toBe(
      `import { Card } from "../../components/card.tsx";
import { label } from "./label.ts";

export default function Example() {
  return <Card>{label}</Card>;
}
`,
    );
    expect(whole.texts["styles/card.css"]).toContain("The CSS of card.tsx.");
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
    const { whole } = await build({
      files: {
        "app/src/recipes/card/index.server.ts": `import { useState } from "react";

export function load() {
  return { useState: String(useState) };
}
`,
        "packages/ariakit-ui/src/styles/panel.ts": `import { cardClass } from "./card.ts";

export const panelClass = \`ui-panel \${cardClass}\`;
`,
        "packages/ariakit-ui/src/styles/pile.ts": `import { panelClass } from "./panel.ts";

export const pileClass = \`ui-pile \${panelClass}\`;
`,
        "packages/ariakit-ui/src/utils/tones.ts": `import type { CardProps } from "../components/card.ariakit.react.tsx";

export const tones: CardProps["tone"][] = ["calm", "loud"];
`,
        [example]: `import { Card } from "@ariakit/ui/components/card.ariakit.react";
import { pileClass } from "@ariakit/ui/styles/pile";
import { tones } from "@ariakit/ui/utils/tones";
import { load } from "./index.server.ts";

export default function Example() {
  return (
    <Card tone={tones[0]} className={pileClass}>
      {load().useState}
    </Card>
  );
}
`,
      },
    });
    const files = Object.entries(whole.infos);
    const client = files.flatMap(([id, info]) => (info.client ? id : []));
    expect(client).toEqual([
      "components/card.tsx",
      // They use the style recipe of the card.
      "components/panel.ts",
      "components/pile.ts",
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

  test("a component in the private folder needs Ariakit Plus", async () => {
    const result = await build(gaugeRepository);
    expectComplete(result);
    const { manifest, docs, plus, models, whole } = result;
    expect(manifest.items["ui/gauge"]).toEqual({
      type: "component",
      title: "Gauge",
      group: "ui",
      use: "Use it for a speed.",
      plus: true,
      entry: "components/gauge.tsx",
      own: ["components/gauge.tsx"],
    });
    const ids = ["components/gauge.tsx", "styles/gauge.css", "utils/marks.ts"];
    // Only its folder decides, and not the license of what it uses.
    const plusIds = Object.entries(whole.infos)
      .filter(([, { license }]) => license === "Ariakit Plus")
      .map(([id]) => id);
    expect(plusIds.filter((id) => !id.startsWith("examples/"))).toEqual(ids);
    expect(Object.keys(plus["card/gauge"] ?? {})).toEqual([
      "examples/card/gauge.tsx",
    ]);
    // Its code is only in the part of the model that needs Ariakit Plus.
    for (const code of ["getMarks", "ui-gauge", "Renders a gauge"]) {
      expect(models.plus).toContain(code);
      expect(models.free).not.toContain(code);
    }
    // Its styles come after the free ones.
    expect(whole.styleOrder).toEqual([
      "styles/ui.css",
      "styles/card.css",
      "styles/gauge.css",
    ]);
    expect(whole.texts["components/gauge.tsx"]).toContain(
      'import { edgeClass } from "./edge.ts";',
    );
    // Everybody can read its docs.
    expect(docs["ui/gauge"]).toContain("- `speed` (`number`): The speed.");
    expect(docs["ui/gauge"]).toContain("- `card/gauge`: Use it for speed.");
    expect(docs.card).toContain("`@/components/ui/gauge`");
  });

  test("the guides are only in their own file", async () => {
    const text = "# Design\n\nA rule.\n";
    const dir = "app/src/plus/guides";
    const result = await build({ files: { [`${dir}/design.md`]: text } });
    const { guides, ...others } = result;
    expect(guides).toEqual({ design: text });
    expect(JSON.stringify(others)).not.toContain("A rule.");
    expect((await build()).guides).toEqual({});

    const files = { [`${dir}/My guide.md`]: text };
    await expect(build({ files })).rejects.toThrow("needs a name such as");
    // An answer of the MCP server would not have all of it.
    const long = { [`${dir}/design.md`]: "é".repeat(8001) };
    await expect(build({ files: long })).rejects.toThrow("more than 16000");
  });

  test("a version without such a component has no model for them", async () => {
    const { manifest, models } = await build();
    expect(Object.keys(models)).toEqual(["free"]);
    expect(Object.keys(manifest.models)).toEqual(["free"]);
  });

  test("gives the same result in another folder", async () => {
    const first = await build();
    const second = await build({ dir: "a/deeper/folder" });
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));

    // Such as `/tmp` on macOS.
    const source = createRepository();
    const link = join(dirname(source), "link");
    fs.symlinkSync(source, link, "junction");
    const third = await buildVersion({
      version,
      commit,
      source: link,
      gone: [],
    });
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
      "`@/components/ui/card`, `@/components/ui/card.css`, and `@/components/ui/edge`",
    );
  });

  test("leaves the drawings of a page out of the docs", async () => {
    const { docs } = await build({
      files: {
        "app/src/recipes/card/index.mdx": `---
title: Card
---

import CardEdgeDetail from "#app/components/drawing/card/edge.react.tsx";
import CardSizeFigure from "#app/components/drawing/card/size.react.tsx";

## Before

<CardSizeFigure client:visible />

Between

<CardEdgeDetail client:visible />

\`\`\`tsx
import { photo } from "./photo.ts";

<Photo src={photo} />
\`\`\`
`,
      },
    });
    expect(docs.card).toMatch(
      /## Before\n\nBetween\n\n```tsx\nimport \{ photo \} from "\.\/photo\.ts";\n\n<Photo src=\{photo\} \/>\n```\n$/,
    );
    expect(docs.card).not.toContain("drawing");
  });

  // The formatter adds it when another statement comes before the elements, and
  // the site doesn't show it.
  test("leaves out the semicolon after the elements that end a fence", async () => {
    const { docs } = await build({
      files: {
        "app/src/recipes/card/index.mdx": `---
title: Card
---

\`\`\`tsx "tone={tone}"
const tone = "calm";

<Card tone={tone} />;
\`\`\`

\`\`\`card.tsx
const tone = "loud";

<Card tone={tone}>Text</Card>;
\`\`\`

\`\`\`tsx
const card = <Card />;
\`\`\`
`,
        [card]:
          repository[card]?.replace(
            ` * <Card tone="loud">
 *   Text
 * </Card>`,
            ` * const tone = "loud";
 *
 * <Card tone={tone} />;`,
          ) ?? "",
      },
    });
    expect(docs.card).toContain(`\`\`\`tsx "tone={tone}"
const tone = "calm";

<Card tone={tone} />
\`\`\`

\`\`\`card.tsx
const tone = "loud";

<Card tone={tone}>Text</Card>
\`\`\`

\`\`\`tsx
const card = <Card />;
\`\`\`
`);
    expect(docs["ui/card"]).toContain(`\`\`\`tsx
const tone = "loud";

<Card tone={tone} />
\`\`\`
`);
  });

  test("names the examples that the text of a page shows", async () => {
    const { docs } = await build({
      files: {
        "app/src/docs/components/card/index.mdx": `---
title: Card
---

import ComponentExample from "#app/components/component-example.astro";
import P1, { source as s1 } from "./large/preview.astro";
import P2, {
  source as s2,
} from "./small/preview.astro";

## Sizes

A large card:

<ComponentExample source={s1}>
  <P1 />
</ComponentExample>

A small card:

<ComponentExample
  source={s2}
  words={['size="small"']}
>
  <P2 />
</ComponentExample>

After
`,
      },
    });
    expect(docs["components/card"]).toMatch(
      /\n\n## Sizes\n\nA large card:\n\nSee the example `components\/card\/large`\.\n\nA small card:\n\nSee the example `components\/card\/small`\.\n\nAfter\n$/,
    );
    expect(docs["components/card"]).not.toMatch(/import|ComponentExample/);
  });

  test("keeps a style recipe apart that our server code needs", async () => {
    const { manifest, files, whole } = await build({
      files: {
        "packages/ariakit-ui/src/utils/mark.server.ts": `import type { CardProps } from "../components/card.ariakit.react.tsx";
import { cardClass } from "../styles/card.ts";

export function getMark(tone: CardProps["tone"]) {
  return \`<p class="\${cardClass}" data-tone="\${tone}"></p>\`;
}
`,
        "app/src/recipes/card/index.server.ts": `import { getMark } from "@ariakit/ui/utils/mark.server";

export const mark = getMark("calm");
`,
        [example]: `import { Card } from "@ariakit/ui/components/card.ariakit.react";
import { cardClass } from "@ariakit/ui/styles/card";
import { mark } from "./index.server.ts";

export default function Example() {
  return <Card className={cardClass}>{mark}</Card>;
}
`,
      },
    });
    const { own } = manifest.items["ui/card"] ?? {};
    expect(own).toEqual(["components/card.tsx", "components/card.styles.ts"]);
    expect(manifest.files["components/card.styles.ts"]?.exports).toEqual([
      "cardClass",
    ]);
    expect(manifest.files["components/card.styles.ts"]?.client).toBeUndefined();
    expect(whole.texts["components/card.tsx"]).toContain(
      'import { cardClass } from "./card.styles.ts";',
    );
    expect(files["examples/card.tsx"]).toContain(
      'import { cardClass } from "../components/card.styles.ts";',
    );
  });

  test("a server file can use a type of a component", async () => {
    const { manifest } = await build({
      files: {
        "packages/ariakit-ui/src/utils/tone.server.ts": `import type { CardProps } from "../components/card.ariakit.react.tsx";

export const tone: CardProps["tone"] = "calm";
`,
        [example]: `import { Card } from "@ariakit/ui/components/card.ariakit.react";
import { tone } from "@ariakit/ui/utils/tone.server";

export default function Example() {
  return <Card tone={tone} />;
}
`,
      },
    });
    expect(manifest.items["ui/card"]?.own).toEqual(["components/card.tsx"]);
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
  test.each<[string, CreateRepositoryParams, string | RegExp]>([
    [
      "an import of a missing file",
      { files: { [example]: `import "./missing.ts";\n` } },
      "The import ./missing.ts of",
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
      {
        files: {
          "packages/ariakit-ui/src/components/new.ariakit.react.tsx": "",
        },
      },
      'app/src/recipes/new/preview.json needs a "title" and a "componentDescription" for the component ui/new',
    ],
    [
      "a component with only the texts of its example",
      {
        previews: {
          "recipes/card": { title: "Card", description: "Use it in a page." },
        },
      },
      'app/src/recipes/card/preview.json needs a "title" and a "componentDescription" for the component ui/card',
    ],
    [
      "texts that are not valid JSON",
      { files: { "app/src/recipes/new/preview.json": `{ "title": "New", }` } },
      /^Error in .*new[\\/]preview\.json: /,
    ],
    [
      "a component with a list of sentences",
      {
        previews: {
          "recipes/new": { title: "New", componentDescription: ["Use it."] },
        },
      },
      /^Error in .*new[\\/]preview\.json: .*componentDescription/,
    ],
    [
      "a component without the sentence",
      {
        previews: {
          "recipes/card": { ...cardPreview, componentDescription: "A box." },
        },
      },
      'The componentDescription in app/src/recipes/card/preview.json needs one sentence that starts with "Use it"',
    ],
    [
      "the texts of a component that is gone",
      {
        previews: {
          "recipes/old": { title: "Old", componentDescription: "Use it." },
        },
      },
      'app/src/recipes/old/preview.json has a "componentDescription", but it is not the file of a component',
    ],
    [
      "the text of a component in the folder of its page",
      {
        previews: {
          "docs/components/card": {
            title: "Card",
            description: "The page of the card. Use it to read about it.",
            componentDescription: "Use it.",
          },
        },
      },
      'app/src/docs/components/card/preview.json has a "componentDescription", but it is not the file of a component',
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
          "recipes/card": { ...cardPreview, description: "A card." },
        },
      },
      'The description of the example card needs one sentence that starts with "Use it"',
    ],
    [
      "an example with two of these sentences",
      {
        previews: {
          "recipes/card": {
            ...cardPreview,
            description: "Use it here. Use it there.",
          },
        },
      },
      'The description of the example card needs one sentence that starts with "Use it"',
    ],
    [
      "an example of a component page without the sentence",
      {
        previews: { "docs/components/card": { title: "Card" } },
      },
      "The description of the example components/card needs",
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
      "a private CSS file that the site does not import",
      {
        ...gaugeRepository,
        files: { ...gaugeRepository.files, "app/src/plus/ui/index.css": "" },
      },
      "app/src/plus/ui/index.css does not import styles/gauge.css",
    ],
    [
      "a private component without its texts",
      {
        files: {
          ...gaugeRepository.files,
          "app/src/plus/recipes/card/gauge/index.react.tsx": null,
        },
      },
      'app/src/plus/recipes/gauge/preview.json needs a "title"',
    ],
    [
      "a free component that needs a private file",
      {
        ...gaugeRepository,
        files: {
          ...gaugeRepository.files,
          [card]: `${repository[card]}export { getMarks } from "../../../../app/src/plus/ui/utils/marks.ts";\n`,
        },
      },
      "which needs Ariakit Plus",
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
      "files of components that import each other",
      {
        files: {
          "packages/ariakit-ui/src/component-texts.ts": `export const componentTexts = {
  box: { title: "Box", use: "Use it for a card." },
  card: { title: "Card", use: "Use it for a box." },
};
`,
          // Our four files have no circle, but the two files of a project do.
          "packages/ariakit-ui/src/components/box.ariakit.react.tsx": `import { cardClass } from "../styles/card.ts";

export function Box() {
  return <div className={cardClass} />;
}
`,
          "packages/ariakit-ui/src/styles/box.ts": `export const boxClass = "ui-box";\n`,
          "packages/ariakit-ui/src/styles/card.ts": `import { boxClass } from "./box.ts";

export const cardClass = \`ui-card \${boxClass}\`;
`,
        },
      },
      "import each other in a loop: box.tsx → card.tsx → box.tsx",
    ],
    [
      "a style recipe with a name of its component",
      {
        files: {
          "packages/ariakit-ui/src/styles/card.ts": `const Card = "ui-card";

export const cardClass = Card;
`,
        },
      },
      "card.tsx would have two top-level Card names, from styles/card.ts and components/card.ariakit.react.tsx",
    ],
    [
      "a server file that needs a file for the client",
      {
        files: {
          "packages/ariakit-ui/src/styles/panel.ts": `import { cardClass } from "./card.ts";

export const panelClass = \`ui-panel \${cardClass}\`;
`,
          "app/src/recipes/card/index.server.ts": `import { panelClass } from "@ariakit/ui/styles/panel";

export const mark = panelClass;
`,
          [example]: `import { mark } from "./index.server.ts";

export default function Example() {
  return <p>{mark}</p>;
}
`,
        },
      },
      "examples/card.server.ts needs components/panel.ts, which is for the client",
    ],
    [
      "a server file whose helper needs a file for the client",
      {
        files: {
          "app/src/recipes/card/helper.ts": `import { cardClass } from "@ariakit/ui/styles/card";

export const mark = cardClass.toUpperCase();
`,
          "app/src/recipes/card/index.server.ts": `export { mark } from "./helper.ts";
`,
          [example]: `import { mark } from "./index.server.ts";

export default function Example() {
  return <p>{mark}</p>;
}
`,
        },
      },
      "examples/card/helper.ts needs components/card.tsx, which is for the client",
    ],
    [
      "a server util that needs a file for the client",
      {
        files: {
          "packages/ariakit-ui/src/utils/use-tone.ts": `import { useState } from "react";

export function useTone() {
  return useState("calm");
}
`,
          "packages/ariakit-ui/src/utils/mark.server.ts": `import { useTone } from "./use-tone.ts";

export const mark = String(useTone);
`,
          "app/src/recipes/card/index.server.ts": `export { mark } from "@ariakit/ui/utils/mark.server";
`,
          [example]: `import { mark } from "./index.server.ts";

export default function Example() {
  return <p>{mark}</p>;
}
`,
        },
      },
      "utils/mark.server.ts needs utils/use-tone.ts, which is for the client",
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

  test("needs an entry", async () => {
    const { manifest: previous } = await build({ files });
    expect(previous.gone).toEqual([]);
    await expect(build({ previous })).rejects.toThrow(
      /These names are gone\..*\n- cardName of components\/card\.tsx$/,
    );
    const { manifest } = await build({ previous, gone: [entry] });
    expect(manifest.gone).toEqual([{ ...entry, since: version }]);
  });

  test("keeps the version of its old entry", async () => {
    // Without the last version, nothing can find the name that is gone.
    const { manifest } = await build();
    expect(manifest.gone).toEqual([]);
    const previous = {
      ...manifest,
      gone: [{ ...entry, since: "2026-12-01" }],
    };
    const later = await build({ previous, gone: [entry] });
    expect(later.manifest.gone).toEqual([{ ...entry, since: "2026-12-01" }]);
    // The last version still had the second name.
    const names = ["cardName", "cardTitle"];
    const last = await build({ previous, gone: [{ ...entry, names }] });
    expect(last.manifest.gone).toEqual([
      { ...entry, since: "2026-12-01" },
      { ...entry, names: ["cardTitle"], since: version },
    ]);
    // A project can come from a version before that one.
    await expect(build({ previous })).rejects.toThrow("These names are gone.");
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
