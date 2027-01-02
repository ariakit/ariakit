/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build } from "vite";
import { expect, onTestFinished, test, vi } from "vitest";
import { MissingPart } from "#app/components/missing-part.react.tsx";
import { missingPlusPlugin } from "./plus-missing.ts";

const gauge = "#app/plus/ui/components/gauge.ariakit.react.tsx";

/** Resolves an import of a file as Vite does, and returns the module's code. */
function importFrom(code: string, source = gauge, hasPlus = false) {
  vi.stubEnv("ARIAKIT_PLUS", "");
  const srcDir = mkdtempSync(join(tmpdir(), "ariakit-missing-"));
  onTestFinished(() => rmSync(srcDir, { recursive: true }));
  if (hasPlus) {
    mkdirSync(join(srcDir, "plus"));
    writeFileSync(join(srcDir, "plus/license.md"), "Ariakit Plus License\n");
  }
  const importer = join(srcDir, "page.astro");
  writeFileSync(importer, code);
  const { resolveId, load } = missingPlusPlugin(srcDir);
  if (typeof resolveId !== "function" || typeof load !== "function") {
    throw new TypeError("The plugin has no hooks");
  }
  // An Astro file has its scripts as modules with a query.
  const id: unknown = Reflect.apply(resolveId, null, [
    source,
    `${importer}?astro&type=script`,
  ]);
  return id ? Reflect.apply(load, null, [id]) : undefined;
}

test("gives a component for each name that a file imports", () => {
  const code = `---
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import type { GaugeProps } from "${gauge}";
import {
  Gauge,
  GaugeMark as Mark,
  type GaugeMarkProps,
} from "${gauge}";
---
<Gauge />`;
  expect(importFrom(code)).toMatch(
    /^export \{ MissingPart as Gauge, MissingPart as GaugeMark \} from /,
  );
});

test("gives a component for each name that a file exports from it", () => {
  const code = importFrom(
    `import { Gauge } from "${gauge}";\nexport { Gauge, GaugeLabel as Label } from "${gauge}";\nexport type { GaugeProps } from "${gauge}";\n`,
  );
  expect(code).toContain("{ MissingPart as Gauge, MissingPart as GaugeLabel }");
  expect(code).not.toContain("GaugeProps");
});

test("finds the replacement from a root outside the app", async () => {
  vi.stubEnv("ARIAKIT_PLUS", "");
  const srcDir = mkdtempSync(join(tmpdir(), "ariakit-missing-"));
  onTestFinished(() => rmSync(srcDir, { recursive: true }));
  mkdirSync(join(srcDir, "components"));
  const missingPart = join(srcDir, "components/missing-part.react.tsx");
  writeFileSync(missingPart, `export const MissingPart = "replacement";\n`);
  const input = join(srcDir, "page.ts");
  writeFileSync(input, `import { Gauge } from "${gauge}";\nalert(Gauge);\n`);
  // Like the root of the browser tests, this folder has no package.json that
  // defines `#app`.
  const output = await build({
    configFile: false,
    logLevel: "silent",
    root: srcDir,
    plugins: [missingPlusPlugin(srcDir)],
    build: { write: false, minify: false, rolldownOptions: { input } },
  });
  expect(JSON.stringify(output)).toContain("replacement");
});

test("does nothing when the private folder is there", () => {
  const code = `import { Gauge } from "${gauge}";\n`;
  expect(importFrom(code, gauge, true)).toBeUndefined();
});

test.each([
  "@ariakit/ui/components/button.ariakit.react",
  // A gallery leaves out these on its own.
  "#app/plus/recipes/gauge/preview.astro",
  // Only a component can be missing.
  "#app/plus/ui/styles/gauge.ts",
])("does not replace %s", (source) => {
  const code = `import { gauge } from "${source}";\n`;
  expect(importFrom(code, source)).toBeUndefined();
});

test("reads the names between comments", () => {
  const code = `export const prerender = false
import {
  Gauge, // The scale's marks; with a "quote"
  /* The text below, */ GaugeLabel,
} from "${gauge}";
`;
  expect(importFrom(code)).toContain(
    "{ MissingPart as Gauge, MissingPart as GaugeLabel }",
  );
});

test.each(["Gauge", "Gauge, { GaugeLabel }", "* as gauge"])(
  "asks for names in place of %s",
  (clause) => {
    const code = `import ${clause} from "${gauge}";\n`;
    expect(() => importFrom(code)).toThrow(`Import the parts of ${gauge}`);
  },
);

test("a missing part shows its content without its own props", () => {
  const props = {
    $kind: "dots",
    maxLines: 4,
    onSelect() {},
    className: "flex",
    "data-app-stripes": true,
  };
  const element = createElement(MissingPart, props, "Text");
  expect(renderToStaticMarkup(element)).toBe(
    '<div class="flex" data-app-stripes="true">Text</div>',
  );
});

test("a missing part shows its code, and scrolls the long lines", () => {
  const html = '<span class="line">const a = 1;</span>';
  const element = createElement(MissingPart, { html });
  expect(renderToStaticMarkup(element)).toBe(
    `<div><pre class="overflow-x-auto">${html}</pre></div>`,
  );
});

test("a missing install block shows the first command", () => {
  const commands = [
    { packageManager: "npm", html: "npm install react", text: "" },
    { packageManager: "pnpm", html: "pnpm add react", text: "" },
  ];
  const element = createElement(MissingPart, { commands });
  expect(renderToStaticMarkup(element)).toBe(
    '<div><pre class="overflow-x-auto">npm install react</pre></div>',
  );
});
