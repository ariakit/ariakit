/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { highlight } from "@ariakit/ui/utils/highlight.server";
import { expect, onTestFinished, test, vi } from "vitest";
import { findPlusCode } from "./plus-check.ts";
import { plusStylesPlugin } from "./plus-folder.ts";
import { missingPlusPlugin } from "./plus-missing.ts";
import { previewConfig } from "./preview-config.ts";
import { resolvePreviewRoots } from "./preview-discovery.ts";
import type { Source } from "./source.ts";
import { collectSource, sourcePlugin } from "./source.ts";

const gauge = "#app/plus/ui/components/gauge.ariakit.react.tsx";

const componentCode = `import { includes } from "@ariakit/ui/utils/includes";
import { gaugeClass } from "../styles/gauge.ts";
import { getMarks } from "../utils/gauge-marks.ts";

export interface GaugeProps {
  /** The value between the two ends of the gauge. */
  value: number;
}

/** Shows a value on a round scale, with a mark for each step of it. */
export function Gauge({ value }: GaugeProps) {
  return <meter className={gaugeClass} value={value} data-in={includes(getMarks(), value)} />;
}
`;

const styleCode = `/** The classes of the round scale, which the component puts on its root. */
export const gaugeClass = "ui-gauge";
`;

const cssCode = `/* The CSS of the gauge style recipe in gauge.ts. The scale is round, and the
   hand of the gauge turns around its center when the value changes. */
@utility ui-gauge {
  rotate: calc(var(--value) * 1deg);
}
`;

const helperCode = `/** Returns the marks of the scale, from the first one to the last one. */
export function getMarks() {
  return [0, 90, 180];
}
`;

const exampleCode = `import { Gauge } from "${gauge}";

export default function Example() {
  return <Gauge value={90} />;
}
`;

const metadata = JSON.stringify({ title: "Gauge", description: "A gauge." });

const appFiles: Record<string, string> = {
  "app/package.json": JSON.stringify({ imports: { "#app/*": "./src/*" } }),
  "app/src/plus/license.md": "",
  "app/src/plus/recipes/gauge/preview.json": metadata,
  "app/src/plus/recipes/gauge/index.react.tsx": exampleCode,
  "app/src/plus/ui/components/gauge.ariakit.react.tsx": componentCode,
  "app/src/plus/ui/styles/gauge.ts": styleCode,
  "app/src/plus/ui/styles/gauge.css": cssCode,
  "app/src/plus/ui/utils/gauge-marks.ts": helperCode,
  "packages/ariakit-ui/src/styles/ui.css": "@theme {}\n",
  "build/index.html": "<h1>Gauge</h1>",
};

/** Creates a checkout with one component that needs Ariakit Plus. */
function createCheckout(files: Record<string, string> = {}) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "ariakit-plus-ui-")));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  for (const [path, content] of Object.entries({ ...appFiles, ...files })) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  // The files import React and `@ariakit/ui`.
  const modules = join(import.meta.dirname, "../../node_modules");
  symlinkSync(modules, join(dir, "node_modules"));
  const srcDir = join(dir, "app/src");
  return { srcDir, buildDir: join(dir, "build"), roots: previewConfig.roots };
}

/** Loads the `?source` module of a preview. */
async function loadSource(srcDir: string, dir: string) {
  const roots = resolvePreviewRoots({ ...previewConfig, srcDir });
  const { load } = sourcePlugin(roots);
  const { resolveId } = missingPlusPlugin(srcDir);
  if (typeof load !== "function" || typeof resolveId !== "function") {
    throw new TypeError("Expected functions");
  }
  const context = {
    addWatchFile() {},
    resolve(path: string, importer: string) {
      const missing: unknown = Reflect.apply(resolveId, null, [path, importer]);
      if (typeof missing === "string") return { id: missing };
      const id = path.startsWith("#app/")
        ? join(srcDir, path.slice("#app/".length))
        : join(dirname(importer), path);
      return { id };
    },
  };
  const id = join(srcDir, dir, "index.react.tsx?source");
  const code: string = await Reflect.apply(load, context, [id]);
  const source: Source = JSON.parse(
    code.replace(/^export default /, "").replace(/;$/, ""),
  );
  return source;
}

test.each([
  ["component", "components/gauge.ariakit.react.tsx", componentCode, "tsx"],
  ["style recipe", "styles/gauge.ts", styleCode, "ts"],
  ["helper", "utils/gauge-marks.ts", helperCode, "ts"],
  ["CSS file", "styles/gauge.css", cssCode, "css"],
] as const)(
  "finds the code of a %s that needs Ariakit Plus",
  async (_, name, code, language) => {
    const app = createCheckout({
      "build/code.html": highlight(code, language).html,
    });
    const { problems } = await findPlusCode(app);
    expect(problems).toContain(`code.html has code of ui (${name})`);
  },
);

test("allows the CSS and the JavaScript that a browser needs", async () => {
  const app = createCheckout({
    "build/style.css": ".ui-gauge{rotate:calc(var(--value) * 1deg)}",
    "build/preview.js": `var a="ui-gauge";function b({value:c}){return d("meter",{className:a,value:c})}`,
  });
  expect(await findPlusCode(app)).toEqual({ examples: 1, problems: [] });
});

test("the source of an example in the private folder has no code", async () => {
  const { srcDir } = createCheckout();
  expect(await loadSource(srcDir, "plus/recipes/gauge")).toEqual({
    name: "gauge",
    fileName: "index.tsx",
    code: "",
    plusLines: exampleCode.trimEnd().split("\n").length,
  });
});

test("the source of a private sandbox without a mark has no code", async () => {
  // A sandbox needs no preview.json, so only its folder can mark it.
  const { srcDir } = createCheckout({
    "app/src/plus/sandbox/gauge-sizes/index.react.tsx": exampleCode,
  });
  expect(await loadSource(srcDir, "plus/sandbox/gauge-sizes")).toMatchObject({
    code: "",
    plusLines: exampleCode.trimEnd().split("\n").length,
  });
});

test.each(["recipes", "docs/components"])(
  "nothing in the free folder %s can import it",
  async (folder) => {
    const { srcDir } = createCheckout({
      [`app/src/${folder}/free/preview.json`]: metadata,
      [`app/src/${folder}/free/index.react.tsx`]: exampleCode,
    });
    await expect(loadSource(srcDir, `${folder}/free`)).rejects.toThrow(
      /free\/index\.react\.tsx is free, but it imports \S+gauge\.ariakit\.react\.tsx, which needs Ariakit Plus/,
    );
  },
);

test("nothing in the free package can import it", async () => {
  const { srcDir } = createCheckout({
    "packages/ariakit-ui/src/utils/marks.ts": `export { getMarks } from "../../../../app/src/plus/ui/utils/gauge-marks.ts";\n`,
    "app/src/sandbox/free/index.react.tsx": `import { getMarks } from "../../../../packages/ariakit-ui/src/utils/marks.ts";\nexport default getMarks;\n`,
  });
  await expect(loadSource(srcDir, "sandbox/free")).rejects.toThrow(
    /utils\/marks\.ts is free, but it imports/,
  );
});

test.each(["recipes", "docs/components"])(
  "nothing in the free folder %s can import it through the site",
  async (folder) => {
    const { srcDir } = createCheckout({
      "app/src/components/speed.react.tsx": `export { Gauge } from "${gauge}";\n`,
      [`app/src/${folder}/free/preview.json`]: metadata,
      [`app/src/${folder}/free/index.react.tsx`]: `import { Gauge } from "#app/components/speed.react.tsx";\nexport default Gauge;\n`,
    });
    await expect(loadSource(srcDir, `${folder}/free`)).rejects.toThrow(
      /free\/index\.react\.tsx is free, but it imports \S+gauge\.ariakit\.react\.tsx through \S+speed\.react\.tsx, which/,
    );
  },
);

test("a sandbox can import it, but its source has no code of it", async () => {
  const { srcDir } = createCheckout({
    "app/src/components/speed.react.tsx": `export { Gauge } from "${gauge}";\n`,
    "app/src/sandbox/direct/index.react.tsx": exampleCode,
    "app/src/sandbox/site/index.react.tsx": `import { Gauge } from "#app/components/speed.react.tsx";\nexport default Gauge;\n`,
  });
  for (const name of ["sandbox/direct", "sandbox/site"]) {
    const { code } = await loadSource(srcDir, name);
    expect(code).toContain("import { Gauge } from");
    expect(code).not.toContain("GaugeProps");
  }
});

test("a sandbox that imports it also has a source without the folder", async () => {
  vi.stubEnv("ARIAKIT_PLUS", "");
  const { srcDir } = createCheckout({
    "app/src/sandbox/direct/index.react.tsx": exampleCode,
  });
  rmSync(join(srcDir, "plus"), { recursive: true });
  const { code } = await loadSource(srcDir, "sandbox/direct");
  expect(code).toContain("export default function Example()");
});

test.each([
  [
    "",
    gauge,
    /free\/index\.react\.tsx is free, but it imports \S+gauge\S+, which/,
  ],
  [
    " through the site",
    "#app/components/speed.react.tsx",
    /free\/index\.react\.tsx is free, but it imports \S+gauge\S+ through \S+speed\.react\.tsx, which/,
  ],
])(
  "a free example cannot import it%s without the folder",
  async (_, path, message) => {
    vi.stubEnv("ARIAKIT_PLUS", "");
    const { srcDir } = createCheckout({
      "app/src/components/speed.react.tsx": `export { Gauge } from "${gauge}";\n`,
      "app/src/recipes/free/preview.json": metadata,
      "app/src/recipes/free/index.react.tsx": `import { Gauge } from "${path}";\nexport default Gauge;\n`,
    });
    rmSync(join(srcDir, "plus"), { recursive: true });
    await expect(loadSource(srcDir, "recipes/free")).rejects.toThrow(message);
  },
);

test("a free example cannot import it through a sandbox", async () => {
  const { srcDir } = createCheckout({
    "app/src/sandbox/speed/speed.react.tsx": `export { Gauge } from "${gauge}";\n`,
    "app/src/recipes/free/preview.json": metadata,
    "app/src/recipes/free/index.react.tsx": `import { Gauge } from "#app/sandbox/speed/speed.react.tsx";\nexport default Gauge;\n`,
  });
  await expect(loadSource(srcDir, "recipes/free")).rejects.toThrow(
    /free\/index\.react\.tsx is free, but it imports \S+gauge\S+ through \S+speed\.react\.tsx, which/,
  );
});

test("a free helper of a private example cannot import it through the site", async () => {
  const speed = "#app/components/speed.react.tsx";
  const { srcDir } = createCheckout({
    "app/src/components/speed.react.tsx": `export { Gauge } from "${gauge}";\n`,
    "app/src/recipes/free/marks.ts": `export { Gauge } from "${speed}";\n`,
    // The private example can use the same file of the site, and does it first.
    "app/src/plus/recipes/speed/index.react.tsx": `import { Gauge } from "${speed}";\nimport { Gauge as Other } from "#app/recipes/free/marks.ts";\nexport default [Gauge, Other];\n`,
  });
  await expect(loadSource(srcDir, "plus/recipes/speed")).rejects.toThrow(
    /free\/marks\.ts is free, but it imports \S+gauge\S+ through \S+speed\.react\.tsx, which/,
  );
});

test("the error names the free file that is nearest to the private one", async () => {
  const { srcDir } = createCheckout({
    "app/src/components/speed.react.tsx": `export { Gauge } from "${gauge}";\n`,
    "app/src/recipes/free/preview.json": metadata,
    "app/src/recipes/free/marks.ts": `export { Gauge } from "#app/components/speed.react.tsx";\n`,
    "app/src/recipes/free/index.react.tsx": `import { Gauge } from "./marks.ts";\nexport default Gauge;\n`,
  });
  await expect(loadSource(srcDir, "recipes/free")).rejects.toThrow(
    "recipes/free/marks.ts is free, but it imports",
  );
});

test("a sibling of a page in no known folder cannot import it", async () => {
  const { srcDir } = createCheckout({
    "app/src/guides/free/page.tsx": "export default function Page() {}\n",
    "app/src/guides/free/layout.tsx": `export { Gauge as default } from "${gauge}";\n`,
  });
  const entry = join(srcDir, "guides/free/page.tsx");
  await expect(collectSource({ entry })).rejects.toThrow(
    "guides/free/layout.tsx is free, but it imports",
  );
});

test("an entry in no known folder cannot import it", async () => {
  const { srcDir } = createCheckout({
    "app/src/guides/free/index.react.tsx": exampleCode,
  });
  await expect(loadSource(srcDir, "guides/free")).rejects.toThrow(
    "guides/free/index.react.tsx is free, but it imports",
  );
});

test("a private part cannot show in the file of a free one", async () => {
  const { srcDir } = createCheckout({
    "packages/ariakit-ui/src/components/gauge.ariakit.react.tsx":
      "export function FreeGauge() {\n  return null;\n}\n",
    // The free one comes first, so its name would hide the private one.
    "app/src/plus/recipes/gauge/index.react.tsx": `import { FreeGauge } from "../../../../../packages/ariakit-ui/src/components/gauge.ariakit.react.tsx";\n${exampleCode}export const free = FreeGauge;\n`,
  });
  const entry = join(srcDir, "plus/recipes/gauge/index.react.tsx");
  await expect(collectSource({ entry })).rejects.toThrow(
    /Duplicate filename: gauge\.tsx \(from \S+ariakit-ui\S+ and \S+plus\S+\)/,
  );
});

test("a private example can import it through the site", async () => {
  const { srcDir } = createCheckout({
    "app/src/components/speed.react.tsx": `export { Gauge } from "${gauge}";\n`,
    "app/src/plus/recipes/speed/preview.json": metadata,
    "app/src/plus/recipes/speed/index.react.tsx": `import { Gauge } from "#app/components/speed.react.tsx";\nexport default Gauge;\n`,
  });
  const source = await loadSource(srcDir, "plus/recipes/speed");
  expect(source).toMatchObject({ code: "", plusLines: 2 });
});

test("the site gets the private styles after the free ones", () => {
  const base = '@import "./base.css";\n@import "./app-shell.css";\n';
  const transform = (srcDir: string, code = base) => {
    const { transform } = plusStylesPlugin(srcDir);
    if (typeof transform !== "object") throw new TypeError("Expected a filter");
    return Reflect.apply(transform.handler, {}, [code]);
  };
  const { srcDir } = createCheckout({ "app/src/plus/ui/index.css": "" });
  expect(transform(srcDir)).toBe(
    '@import "./base.css";\n@import "../plus/ui/index.css";\n@import "./app-shell.css";\n',
  );
  expect(() => transform(srcDir, "")).toThrow("There is no @import");
  // A checkout without access has no such file.
  expect(transform(createCheckout().srcDir)).toBeUndefined();
});
