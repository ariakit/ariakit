/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import fs from "node:fs";
import { join, resolve } from "node:path";
import { createComposer } from "ariakit/compose";
import type { ComposedFile } from "ariakit/compose";
import { joinModels } from "ariakit/compose/model";
import type { Model } from "ariakit/compose/model";
import { versionFilesSchema } from "ariakit/protocol";
import type { FileId, VersionFiles } from "ariakit/protocol";
import { format } from "oxfmt";
import { describe, expect, onTestFinished, test } from "vitest";
import { splitModel } from "./cli-model-parts.ts";
import { buildModel } from "./cli-model.ts";

const rootDir = resolve(import.meta.dirname, "../../..");
const fixturesDir = join(rootDir, "packages/ariakit/fixtures");
const packageDir = join(rootDir, "app");
const styleOrder = ["ui", "frame", "control", "button", "input", "dialog"].map(
  (name): FileId => `styles/${name}.css`,
);

/** A copy of the small library, with these changes. */
function createSource(changes: Record<string, string>) {
  // Inside of the repository, so that the types of the packages are there.
  const dir = fs.mkdtempSync(join(rootDir, "app/node_modules/.model-"));
  onTestFinished(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(join(fixturesDir, "source/2026-12-01"), dir, { recursive: true });
  for (const [path, text] of Object.entries(changes)) {
    fs.writeFileSync(join(dir, path), text);
  }
  return dir;
}

function buildSource(dir: string, examples: Record<string, VersionFiles> = {}) {
  const root = { dir, importPath: "@ariakit/ui", isPlus: false };
  return buildModel({ packageDir, roots: [root], styleOrder, examples });
}

function build(
  changes: Record<string, string> = {},
  examples?: Record<string, VersionFiles>,
) {
  return buildSource(createSource(changes), examples);
}

function getText({ header, pieces }: ComposedFile) {
  return [header, ...pieces.map(({ text }) => text)].join("\n\n");
}

/** The text of a composed file. */
function composeFile(model: Model, components: string[], path: string) {
  const { files } = createComposer(model).compose({ components });
  const file = files.find((file) => file.path === path);
  return file ? getText(file).trimStart() : undefined;
}

/** The texts of all examples of a version, by the name of their file. */
function readExamples(dir: string) {
  const plusFiles = fs.globSync("plus/**/*.json", { cwd: dir });
  return [join(dir, "files.json"), ...plusFiles.map((path) => join(dir, path))]
    .map((path) => versionFilesSchema.parse(JSON.parse(readText(path))))
    .reduce((all, files) => ({ ...all, ...files }));
}

function readText(path: string) {
  return fs.readFileSync(path, "utf8");
}

// The program tests use these models. To write them again, run this test with
// `--update`. Then write their hashes into the manifests.
test.each(["2026-12-01", "2026-12-15"])(
  "the model of the fixture %s is up to date",
  async (version) => {
    const dir = join(fixturesDir, "versions", version);
    const model = buildModel({
      packageDir,
      roots: [
        {
          dir: join(fixturesDir, "source", version),
          importPath: "@ariakit/ui",
          isPlus: false,
        },
      ],
      styleOrder,
      examples: { all: readExamples(dir) },
    });
    // As the formatter of the repository writes the file.
    const json = JSON.stringify(model, null, 2);
    const { code } = await format("model.json", json, { printWidth: 80 });
    await expect(code).toMatchFileSnapshot(join(dir, "model.json"));
  },
);

describe("the model", () => {
  test("has what the examples use without a component", () => {
    const code = `import { frame } from "../components/frame.tsx";
import { Input } from "../components/input.tsx";
import { getSpacing } from "../utils/styles.ts";

export default () => <Input {...frame.jsx({ $p: getSpacing(1) })} className="ui-spacing-em" label="" />;
`;
    const model = build({}, { form: { "examples/form.tsx": code } });
    expect(model.publicNames).toEqual([
      { key: "styles/frame.ts#frame", component: "frame" },
      { key: "utils/styles.ts#getSpacing", component: "frame" },
    ]);
    expect(model.publicCss).toEqual(["utility:ui-spacing-em"]);
    // The file of the component exports it, and so does the one of the helper.
    const { files } = createComposer(model).compose({ components: ["frame"] });
    const texts = Object.fromEntries(
      files.map((file) => [file.path, getText(file)]),
    );
    expect(texts["frame.tsx"]).toContain("export const frame = cv(");
    expect(texts["ui.ts"]).toContain("export function getSpacing(");
    expect(texts["ui.css"]).toContain("@utility ui-spacing-em {");
  });

  test.each([
    {
      name: "an example with a name that nothing exports",
      code: `import { Missing } from "../components/input.tsx";\n`,
      message:
        "The example form imports Missing, which components/input.tsx does not export",
    },
    {
      name: "an example with all of a file",
      code: `import * as field from "../components/input.tsx";\n`,
      message:
        "An example imports all of components/input.tsx. Name each part.",
    },
  ])("stops for $name", ({ code, message }) => {
    expect(() => build({}, { form: { "examples/form.tsx": code } })).toThrow(
      message,
    );
  });

  test.each([
    {
      name: "code that it does not know",
      path: "styles/input.ts",
      text: `import { cv } from "clava";
const name = "class";
export const input = cv({ [name]: "a" });
`,
      message: "input.ts:3: a computed name",
    },
    {
      name: "a CSS rule that it does not know",
      path: "styles/input.css",
      text: ".input {\n  color: red;\n}\n",
      message: "input.css has an unknown statement: .input {",
    },
  ])("stops for $name", ({ path, text, message }) => {
    expect(() => build({ [path]: text })).toThrow(message);
  });

  test("a helper has the same name with each set of components", () => {
    const badge = `import { cv } from "clava";
import { getSpacing } from "../utils/styles.ts";

export const badge = cv({ style: { padding: getSpacing(1) } });
`;
    const card = `import { useId } from "react";
import { getSpacing } from "../utils/styles.ts";

const DELAY = 100;

function getSpace(items: string[]) {
  return items.length * DELAY;
}

function useLabel(id?: string) {
  return id ?? useId();
}

export function Card({ items }: { items: string[] }) {
  const label = useLabel();
  return <div id={label} style={{ gap: getSpace(items), top: getSpacing(1) }} />;
}
`;
    const input = `const DELAY = 200;

function getSpace() {
  return DELAY;
}

export function Input() {
  return <input data-space={getSpace()} />;
}
`;
    const model = build({
      "styles/badge.ts": badge,
      "components/card.ariakit.react.tsx": card,
      "components/input.ariakit.react.tsx": input,
    });
    const text = composeFile(model, ["input"], "input.tsx");
    expect(text).toBe(`const INPUT_DELAY = 200;

function getInputSpace() {
  return INPUT_DELAY;
}

export function Input() {
  return <input data-space={getInputSpace()} />;
}`);
    const all = ["input", "card", "badge"];
    expect(composeFile(model, all, "input.tsx")).toBe(text);
    const cardText = composeFile(model, all, "card.tsx");
    expect(cardText).toContain("\nfunction getSpace(");
    // Another file has the hook `useLabel`, and a hook starts with `use`.
    expect(cardText).toContain("function useCardLabel(");
    expect(cardText).toContain("= useCardLabel();");
  });

  test("a helper cannot have the name that a package gives", () => {
    const card = `function useId() {
  return "card";
}

export function Card() {
  return <div id={useId()} />;
}
`;
    const model = build({ "components/card.ariakit.react.tsx": card });
    const text = composeFile(model, ["card"], "card.tsx");
    expect(text).toContain("id={useCardId()}");
  });

  test("two exports cannot have the same name", () => {
    const card = `export function Badge() {
  return <div />;
}
`;
    expect(() => build({ "components/card.ariakit.react.tsx": card })).toThrow(
      "card.ariakit.react.tsx:1: another export or import has the name Badge",
    );
  });

  test("a type names a style recipe that fits when another one is whole", () => {
    const control = `import type { VariantProps } from "clava";
import { cv } from "clava";

export const control = cv({ variants: { $size: { small: "p-1" } } });

export function isSmall(variants: VariantProps<typeof control>) {
  return variants.$size === "small";
}
`;
    const createComponent = (name: string, recipe: string) =>
      `import { isSmall } from "../styles/control.ts";
import { ${recipe} } from "../styles/${recipe}.ts";

export function ${name}() {
  return <div {...${recipe}.jsx({})} data-small={isSmall({})} />;
}
`;
    const model = build({
      "styles/control.ts": control,
      "components/button.ariakit.react.tsx": createComponent(
        "Button",
        "button",
      ),
      "components/input.ariakit.react.tsx": createComponent("Input", "input"),
    });
    const { files } = createComposer(model).compose({
      components: ["button", "input"],
      whole: { "styles/button.ts#button": ["styles/control.ts#control"] },
    });
    const text = files.map(getText).join("\n");
    // Only the input extends it, but the button has its variants too.
    expect(text).toContain("variants: VariantProps<typeof control>");
    expect(text).toContain("const control = cv(");
    expect(text).toContain("extend: [control]");
  });

  test("a whole style recipe extends what can no longer merge into it", () => {
    // In a new version, a default can have a value for the one of another style
    // recipe.
    const model = build({
      "styles/frame.ts": `import { cv } from "clava";

function getSize(open?: unknown) {
  return open ? "large" : undefined;
}

export const frame = cv({
  class: "frame",
  variants: { $open: "open", $size: { small: "p-1", large: "p-2" } },
  defaultVariants: {
    $size: (_defaultValue, variants) => getSize(variants.$open),
  },
});
`,
      "styles/control.ts": `import { cv } from "clava";
import { frame } from "./frame.ts";

export const control = cv({
  extend: [frame],
  class: "control",
  defaultVariants: { $size: (defaultValue) => defaultValue ?? "small" },
});
`,
      "styles/button.ts": `import { cv } from "clava";
import { control } from "./control.ts";

export const button = cv({ extend: [control], class: "button" });
`,
    });
    const merged = ["styles/control.ts#control", "styles/frame.ts#frame"];
    const { files } = createComposer(model).compose({
      components: ["button"],
      whole: { "styles/button.ts#button": merged },
    });
    const text = files.map(getText).join("\n");
    expect(text).toMatch(
      /const button = cv\(\{\s+extend: \[frame\],\s+class: \[\s*"control",\s+"button"/,
    );
    expect(text).not.toContain("const control");
  });

  test("a style recipe does not extend what an edited one has already", () => {
    const model = build({
      "styles/segment.ts": `import { cv } from "clava";
import { frame } from "./frame.ts";

export const segment = cv({ extend: [frame], class: "segment" });
`,
      "styles/button.ts": `import { cv } from "clava";
import { control } from "./control.ts";
import { segment } from "./segment.ts";

export const button = cv({ extend: [control, segment], class: "button" });
`,
    });
    const { files } = createComposer(model).compose({
      components: ["button", "frame"],
      whole: { "styles/control.ts#control": ["styles/frame.ts#frame"] },
    });
    const text = files.map(getText).join("\n");
    // The frame comes with the control. After it, the padding of the frame
    // would win over the one of the control.
    expect(text).toMatch(/const button = cv\(\{\s+extend: \[control\],/);
  });

  test("another component changes no default that comes from an edited one", () => {
    const model = build({
      "styles/segment.ts": `import { cv } from "clava";
import { frame } from "./frame.ts";

export const segment = cv({ extend: [frame], class: "segment" });
`,
      "styles/input.ts": `import { cv } from "clava";
import { segment } from "./segment.ts";

export const input = cv({ extend: [segment], class: "input" });
export const inputHint = cv({ class: "input-hint" });
`,
      "styles/button.ts": `import { cv } from "clava";
import { control } from "./control.ts";
import { segment } from "./segment.ts";

export const button = cv({ extend: [control, segment], class: "button" });
`,
    });
    const compose = (components: string[]) => {
      const { files } = createComposer(model).compose({
        components,
        whole: { "styles/control.ts#control": ["styles/frame.ts#frame"] },
      });
      return new Map(
        files
          .flatMap(({ pieces }) => pieces)
          .map(({ name, text }) => [name, text]),
      );
    };
    const before = compose(["button", "frame"]);
    const after = compose(["button", "frame", "input"]);
    // The input needs the segment too, which extends the frame. After the
    // control, the padding of that frame would win over the edited one.
    expect(before.has("segment")).toBe(false);
    expect(after.has("segment")).toBe(true);
    expect(after.get("button")).toMatch(/cv\(\{\s+extend: \[control\],/);
    expect(after.get("button")).not.toContain("$p");
    expect(after.get("button")).toBe(before.get("button"));
  });

  test("a type can name a base that each style recipe has a copy of", () => {
    const createRecipe = (name: string) => `import { cv } from "clava";
import { control } from "./control.ts";
import { segment } from "./segment.ts";

export const ${name} = cv({ extend: [control, segment], class: "${name}" });
export const ${name}Hint = cv({ class: "${name}-hint" });
`;
    const model = build({
      "styles/segment.ts": `import type { VariantProps } from "clava";
import { cv } from "clava";
import { frame } from "./frame.ts";

export const segment = cv({ extend: [frame], class: "segment" });

export function hasPadding(variants: VariantProps<typeof segment>) {
  return variants.$p != null;
}
`,
      "styles/button.ts": createRecipe("button"),
      "styles/input.ts": createRecipe("input"),
      "components/button.ariakit.react.tsx": `import { button } from "../styles/button.ts";
import { hasPadding } from "../styles/segment.ts";

export function Button() {
  return <button type="button" {...button.jsx({})} hidden={hasPadding({})} />;
}
`,
    });
    const text = createComposer(model)
      .compose({
        components: ["button", "input"],
        whole: { "styles/control.ts#control": ["styles/frame.ts#frame"] },
      })
      .files.map(getText)
      .join("\n");
    expect(text).toMatch(/const button = cv\(\{\s+extend: \[control\],/);
    expect(text).toMatch(/const input = cv\(\{\s+extend: \[control\],/);
    expect(text).toContain("variants: VariantProps<typeof segment>");
    expect(text).toContain("const segment = cv(");
  });

  test("an edited base takes no default of the one before it back", () => {
    const model = build({
      "styles/segment.ts": `import { cv } from "clava";
import { frame } from "./frame.ts";

export const segment = cv({ extend: [frame], class: "segment" });
`,
      "styles/button.ts": `import { cv } from "clava";
import { control } from "./control.ts";
import { segment } from "./segment.ts";

export const button = cv({ extend: [control, segment], class: "button" });
`,
    });
    const text = createComposer(model)
      .compose({
        components: ["button", "frame", "input"],
        whole: { "styles/segment.ts#segment": ["styles/frame.ts#frame"] },
      })
      .files.map(getText)
      .join("\n");
    // The segment has a frame inside, whose padding is 4.
    expect(text).toMatch(
      /const button = cv\(\{\s+extend: \[control, segment\],\s+class: "button",\s+defaultVariants: \{\s+\$p: 2,\s+\},/,
    );
  });

  test("a base sees the fixed defaults of what extends it", () => {
    const model = build({
      "styles/frame.ts": `import { cv } from "clava";

function hasNoGap(variants: { $gap?: number }) {
  return variants.$gap == null;
}

export const frame = cv({
  class: "frame",
  variants: { $gap: (_value: number) => "gap", $open: "open" },
  refine({ variants, setVariants }) {
    if (!hasNoGap(variants)) return;
    setVariants({ $open: true });
  },
});
`,
      "styles/control.ts": `import { cv } from "clava";
import { frame } from "./frame.ts";

export const control = cv({
  extend: [frame],
  class: "control",
  defaultVariants: { $gap: (defaultValue) => defaultValue ?? 2 },
});
`,
      "styles/button.ts": `import { cv } from "clava";
import { control } from "./control.ts";

export const button = cv({
  extend: [control],
  class: "button",
  defaultVariants: { $gap: 1 },
});
`,
    });
    const text = createComposer(model)
      .compose({ components: ["button", "frame"] })
      .files.map(getText)
      .join("\n");
    // In a function, as `defaultValue = 1`, the frame would not see it at
    // first.
    expect(text).toMatch(/const button = cv\(\{\s+extend: \[control\],/);
    expect(text).toContain("defaultVariants: { $gap: 1 },");
  });

  test("a type with the names of the variants keeps its style recipe", () => {
    const model = build({
      "components/button.ariakit.react.tsx": `import type { VariantProps } from "clava";
import { button } from "../styles/button.ts";
import type { frame } from "../styles/frame.ts";

type FrameKey = keyof VariantProps<typeof frame>;

export interface ButtonProps extends Pick<
  VariantProps<typeof button>,
  FrameKey
> {}

export function Button(props: ButtonProps) {
  return <button type="button" {...button.jsx(props)} />;
}
`,
    });
    const text = composeFile(model, ["button"], "button.tsx");
    expect(text).toContain("type FrameKey = keyof VariantProps<typeof frame>;");
    expect(text).toContain("const frame = cv(");
  });

  test("only another name of a style recipe is an alias", () => {
    const button = readText(
      join(
        fixturesDir,
        "source/2026-12-01/components/button.ariakit.react.tsx",
      ),
    );
    const code = `const first = 42;\nconst second = first;\n`;
    const model = build({
      "components/button.ariakit.react.tsx": button
        .replace("export interface", `${code}\nexport interface`)
        .replace('type="button"', 'type="button" tabIndex={second}'),
    });
    const text = composeFile(model, ["button"], "button.tsx");
    expect(text).toContain("const first = 42;");
    expect(text).toContain("const second = first;");
  });

  test("an example can import the file with only the style recipe", () => {
    const code = `import { frame } from "../components/frame.styles.ts";\n`;
    const model = build({}, { form: { "examples/form.tsx": code } });
    expect(model.publicNames).toEqual([
      { key: "styles/frame.ts#frame", component: "frame" },
    ]);
  });

  /** Merges a style recipe into another one, and returns the result. */
  function mergeRecipes(base: string, own: string) {
    const start = 'import { cv } from "clava";\n';
    const model = build({
      "styles/frame.ts": `${start}${base}`,
      "styles/control.ts": `${start}import { frame } from "./frame.ts";\n${own}`,
      "styles/button.ts": `${start}import { control } from "./control.ts";
export const button = cv({ extend: [control], class: "button" });
`,
    });
    const { files } = createComposer(model).compose({ components: ["button"] });
    return files.map(getText).join("\n");
  }

  test.each([
    { condition: "+variants.$open", isSame: true },
    { condition: "variants.$open == true", isSame: true },
    { condition: "!variants.$open", isSame: false },
    { condition: "variants.$open == null", isSame: false },
  ])("knows what $condition is without the variant", (params) => {
    const { condition, isSame } = params;
    const text = mergeRecipes(
      `export const frame = cv({
  class: "frame",
  variants: { $open: "open" },
  refine({ variants, addClass }) {
    if (${condition}) addClass("matched");
  },
});
`,
      `export const control = cv({ extend: [frame], variants: { $open: null } });
`,
    );
    expect(text).toContain('addClass("matched")');
    expect(text.includes(condition)).toBe(isSame);
  });

  test.each(["null", "undefined"])(
    "a default without a value, such as %s, uses the next one",
    (value) => {
      const text = mergeRecipes(
        `export const frame = cv({
  class: "frame",
  variants: { $size: { small: "p-1", large: "p-2" } },
  defaultVariants: { $size: (defaultValue) => defaultValue ?? ${value} },
});
`,
        `export const control = cv({
  extend: [frame],
  defaultVariants: {
    $size: (defaultValue) => {
      if (defaultValue == null) return "large";
      return defaultValue;
    },
  },
});
`,
      );
      expect(text).toContain('"large"');
    },
  );

  test("a style recipe stays apart when both have a variable", () => {
    const getRecipe = (code: string) => `  refine({ variants, addClass }) {
    ${code}
    addClass(tone);
  },
});
`;
    const base = `export const frame = cv({\n  class: "frame",\n`;
    const own = "export const control = cv({\n  extend: [frame],\n";
    const text = mergeRecipes(
      base + getRecipe("const { tone } = { tone: `a ${variants}` };"),
      own +
        getRecipe("const { tone, hue } = { tone: `b ${variants}`, hue: 1 };"),
    );
    expect(text).toMatch(/extend: \[frame\]/);
  });

  test("a default without a value uses the next fallback", () => {
    const text = mergeRecipes(
      `export const frame = cv({
  class: "frame",
  variants: { $size: { small: "p-1", large: "p-2" } },
  defaultVariants: { $size: (defaultValue) => defaultValue ?? null },
});
`,
      `export const control = cv({
  extend: [frame],
  defaultVariants: { $size: (defaultValue) => defaultValue ?? "small" },
});
`,
    );
    expect(text).toContain('?? "small"');
  });

  test("a style recipe stays apart when a variable would hide its own", () => {
    const text = mergeRecipes(
      `const tone = "outer";
export const frame = cv({
  class: "frame",
  refine({ addClass }) {
    addClass(tone);
  },
});
`,
      `export const control = cv({
  extend: [frame],
  refine({ addClass }) {
    const tone = "inner";
    addClass(tone);
  },
});
`,
    );
    expect(text).toMatch(/const button = cv\(\{\s+extend: \[frame\]/);
    expect(text).toContain("const frame = cv(");
  });

  test("a style recipe stays apart when its type would need itself", () => {
    const model = build({
      "styles/control.ts": `import { cv } from "clava";
import type { VariantProps } from "clava";
import { frame } from "./frame.ts";

export const control = cv({
  extend: [frame],
  class: "ui-control",
  variants: { $wide: "w-full" },
});

export function isWide(variants: VariantProps<typeof control>) {
  return !!variants.$wide;
}
`,
      "styles/button.ts": `import { cv } from "clava";
import { control, isWide } from "./control.ts";

export const button = cv({
  extend: [control],
  class: "ui-button",
  variants: { $kind: { plain: "bg-transparent", wide: "p-4" } },
  defaultVariants: {
    $kind: (_defaultValue, variants) => isWide(variants) ? "wide" : "plain",
  },
});
`,
    });
    const text = composeFile(model, ["button"], "button.tsx");
    expect(text).toContain("extend: [control],");
    expect(text).toContain("variants: VariantProps<typeof control>");
  });
});

// Runs our source and the merged code with Clava itself, so this holds for each
// rule of `extend`, and not only for the texts that we expect.
test("a merged style recipe gives the same classes and styles", async () => {
  const dir = createSource({
    "styles/frame.ts": `import { cv } from "clava";

export const frame = cv({
  class: "frame",
  variants: {
    $tone: { calm: "calm", loud: ["loud", "loud-frame"] },
    $open: "open",
    $p: (value: number | string) => ({
      class: "p",
      style: { "--p": String(value) },
    }),
  },
  defaultVariants: { $tone: "calm", $p: 4 },
  refine({ variants, setVariants }) {
    if (!variants.$open) return;
    setVariants({ $p: 8 });
  },
});
`,
    "styles/control.ts": `import { cv } from "clava";
import { frame } from "./frame.ts";

function isLoud(tone: unknown) {
  return tone === "loud";
}

function isQuiet(tone: unknown) {
  return tone === "quiet";
}

export const control = cv({
  extend: [frame],
  class: "control",
  variants: {
    $tone: { quiet: "quiet", loud: "loud-control" },
    $size: { small: "small", large: "large" },
  },
  defaultVariants: {
    $size(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      return variants.$tone === "loud" ? "large" : "small";
    },
  },
  refine({ variants, addClass }) {
    if (variants.$size !== "large") return;
    addClass("refined");
    if (!(isLoud(variants.$tone) || isQuiet(variants.$tone))) return;
    if (variants.$open) {
      addClass("open-and-not-calm");
    }
  },
});
`,
    "styles/button.ts": `import { cv } from "clava";
import { control } from "./control.ts";

export const button = cv({
  extend: [control],
  class: ["button", "font-medium"],
  variants: { $open: ["button-open", "ring"], $tone: { calm: "button-calm" } },
  defaultVariants: {
    $tone: "quiet",
    $size(defaultValue, variants) {
      if (variants.$open) return "large";
      return defaultValue;
    },
  },
});
`,
  });
  const text = composeFile(buildSource(dir), ["button"], "button.tsx") ?? "";
  expect(text).not.toContain("extend:");
  const code = text.slice(0, text.indexOf("export interface"));
  fs.writeFileSync(join(dir, "styles/merged.ts"), code);
  const source = await import(join(dir, "styles/button.ts"));
  const merged = await import(join(dir, "styles/merged.ts"));
  const values = {
    $tone: [undefined, "calm", "loud", "quiet", "unset"],
    $open: [undefined, true, false],
    $size: [undefined, "small", "large"],
    $p: [undefined, 0, "1px"],
  };
  let count = 0;
  for (const $tone of values.$tone) {
    for (const $open of values.$open) {
      for (const $size of values.$size) {
        for (const $p of values.$p) {
          const all = { $tone, $open, $size, $p };
          const props = Object.fromEntries(
            Object.entries(all).filter(([, value]) => value !== undefined),
          );
          const getResult = (module: typeof source) => {
            const { className, style } = module.button.jsx(props);
            // The order of the names in the attribute changes nothing.
            return { classes: className.split(" ").sort(), style };
          };
          expect({ props, ...getResult(merged) }).toEqual({
            props,
            ...getResult(source),
          });
          count++;
        }
      }
    }
  }
  expect(count).toBe(135);
});

describe("the part with Ariakit Plus", () => {
  test("has the names that only its examples need", () => {
    const [unit] = build().units.filter(({ name }) => name === "getSpacing");
    const model = build();
    const name = { key: "utils/accent.ts#getAccent", component: "input" };
    if (!unit) throw new Error("There is no getSpacing");
    model.units.push({
      ...unit,
      key: name.key,
      name: "getAccent",
      module: "utils/accent.ts",
      plus: true,
    });
    model.publicNames.push(name);
    const { free, plus } = splitModel(model);
    expect(free.publicNames).not.toContainEqual(name);
    expect(plus.publicNames).toEqual([name]);
    expect(() =>
      createComposer(free).compose({ components: ["input"] }),
    ).not.toThrow();
  });

  test("is only in its own model, and both together are the whole one", () => {
    const dir = fs.mkdtempSync(join(rootDir, "app/node_modules/.model-"));
    onTestFinished(() => fs.rmSync(dir, { recursive: true, force: true }));
    const [free, plus] = [join(dir, "free"), join(dir, "plus")];
    const source = join(fixturesDir, "source/2026-12-15");
    fs.cpSync(source, free, { recursive: true });
    fs.mkdirSync(join(plus, "components"), { recursive: true });
    const text = fs
      .readFileSync(join(source, "components/select.ariakit.react.tsx"), "utf8")
      .replace(/"\.\.\/(.+?)\.ts"/g, '"@ariakit/ui/$1"');
    fs.rmSync(join(free, "components/select.ariakit.react.tsx"));
    fs.writeFileSync(join(plus, "components/select.ariakit.react.tsx"), text);
    const model = buildModel({
      packageDir,
      roots: [
        { dir: free, importPath: "@ariakit/ui", isPlus: false },
        { dir: plus, importPath: "#app/plus/ui", isPlus: true },
      ],
      styleOrder,
      examples: {},
    });
    const parts = splitModel(model);
    expect(parts.free.components).not.toContain("select");
    // Not `not.toContain`, which would print the whole model in the log.
    expect(JSON.stringify(parts.free).includes("Select")).toBe(false);
    expect(parts.plus.components).toEqual(["select"]);
    const joined = createComposer(joinModels(parts.free, parts.plus));
    const whole = createComposer(model);
    const { components } = model;
    expect(joined.compose({ components })).toEqual(
      whole.compose({ components }),
    );
  });
});
