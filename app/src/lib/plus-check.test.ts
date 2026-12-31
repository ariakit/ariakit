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
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { highlight } from "@ariakit/ui/utils/highlight.server";
import { expect, onTestFinished, test } from "vitest";
import { findPlusCode } from "./plus-check.ts";
import type { PreviewRootOptions } from "./preview-discovery.ts";
import { sourcePlugin } from "./source.ts";

const roots: PreviewRootOptions[] = [
  { kind: "recipes", dir: "recipes", metadataRequired: true },
  { kind: "sandbox", dir: "sandbox", metadataRequired: false },
];

const imports = `import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { useState } from "react";
import type { ReactNode } from "react";
`;

/** Both examples import it. */
const helperCode = `/** The number of the step after this one, which can be the last one. */
export function getNextStep(step: number, count: number) {
  return Math.min(step + 1, count);
}
`;

const plusCode = `${imports}import { getSavedStep } from "../saved-step.ts";
import { getNextStep } from "../steps.ts";

interface StepsProps {
  children: ReactNode;
}

function Steps({ children }: StepsProps) {
  return <ol className="flex gap-4">{children}</ol>;
}

// Remembers the step of the person, also after a reload of the page.
export default function Example() {
  const [step, setStep] = useState(() => getSavedStep(null));
  return (
    <Steps>
      <li>
        <Button onClick={() => setStep(getNextStep(step, 3))}>
          Step {step} & more
        </Button>
      </li>
    </Steps>
  );
}
`;

const freeCode = `${imports}import { getNextStep } from "./steps.ts";

export default function Example() {
  const [step, setStep] = useState(1);
  return <Button onClick={() => setStep(getNextStep(step, 9))}>{step}</Button>;
}
`;

/** Only the Plus example imports it. */
const plusHelperCode = `/** Reads the step that the person saw last, or the first one. */
export function getSavedStep(value: string | null) {
  return Math.max(Number(value), 1);
}
`;

function escapeHTML(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
}

/** Creates an app with a free and a Plus example, and the files of a build. */
function createApp(build: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "ariakit-plus-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  const write = (path: string, content: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  };
  // The examples import React.
  const modules = join(import.meta.dirname, "../../node_modules");
  symlinkSync(modules, join(dir, "node_modules"));
  const recipes = "src/recipes/steps";
  write(`${recipes}/preview.json`, `{ "title": "Steps" }`);
  write(`${recipes}/index.react.tsx`, freeCode);
  write(`${recipes}/steps.ts`, helperCode);
  write(`${recipes}/saved-step.ts`, plusHelperCode);
  write(
    `${recipes}/saved/preview.json`,
    `{ "title": "Saved Steps", "plus": true }`,
  );
  write(`${recipes}/saved/index.react.tsx`, plusCode);
  write("build/index.html", "<h1>Steps</h1>");
  for (const [path, content] of Object.entries(build)) {
    write(`build/${path}`, content);
  }
  const srcDir = join(dir, "src");
  return { srcDir, roots, buildDir: join(dir, "build") };
}

test.each([
  ["a page", "code.html", highlight(plusCode, "tsx").html],
  ["an attribute", "code.html", `<p title="${plusCode}"></p>`],
  ["a module", "code.js", `export default ${JSON.stringify(plusCode)};`],
  ["data", "code.json", JSON.stringify(highlight(plusCode, "tsx"))],
  ["a source map", "code.js.map", JSON.stringify({ sources: [plusCode] })],
  [
    "the props of an island",
    "code.html",
    `<astro-island props="${escapeHTML(JSON.stringify(highlight(plusCode, "tsx")))}">`,
  ],
  [
    "escaped data",
    "code.js",
    JSON.stringify(highlight(plusCode, "tsx")).replaceAll("<", "\\u003C"),
  ],
])("finds the code of a Plus example in %s", async (_, path, content) => {
  const { problems } = await findPlusCode(createApp({ [path]: content }));
  expect(problems).toEqual([`${path} has code of steps/saved (index.tsx)`]);
});

test("finds a helper that only a Plus example has", async () => {
  const page = { "code.html": highlight(plusHelperCode, "ts").html };
  const { problems } = await findPlusCode(createApp(page));
  expect(problems).toEqual([
    "code.html has code of steps/saved (saved-step.ts)",
  ]);
});

test("finds the code of a Plus example that a sandbox shows", async () => {
  const app = createApp({ "code.html": highlight(plusCode, "tsx").html });
  const dir = join(app.srcDir, "sandbox/steps-copy");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "index.react.tsx"),
    `export { default } from "../../recipes/steps/saved/index.react.tsx";\n`,
  );
  const { problems } = await findPlusCode(app);
  expect(problems).toEqual(["code.html has code of steps/saved (index.tsx)"]);
});

test("finds a comment before a string", async () => {
  // Only the comment is no part of the live preview.
  const code = `const steps = [
  // The first step asks for the name of the team and for its address.
  "Name",
];
window.name = steps.join();
`;
  const app = createApp({ "code.html": highlight(code, "tsx").html });
  const dir = join(app.srcDir, "recipes/steps/saved");
  writeFileSync(join(dir, "names.ts"), code);
  const entry = `import "./names.ts";\n${plusCode}`;
  writeFileSync(join(dir, "index.react.tsx"), entry);
  const { problems } = await findPlusCode(app);
  expect(problems).toEqual(["code.html has code of steps/saved (names.ts)"]);
});

test("finds the code after a long list in a short time", async () => {
  const items = Array.from(
    { length: 2000 },
    (_, i) => `  "City ${i} of ${i}",`,
  );
  const code = `const cities = [\n${items.join("\n")}\n];
window.name = cities.join();
export default function getCityNames() {}
`;
  const end = code.slice(code.indexOf(`  "City 1990`));
  const app = createApp({ "code.html": highlight(end, "tsx").html });
  const dir = join(app.srcDir, "recipes/steps/saved");
  writeFileSync(join(dir, "cities.ts"), code);
  const entry = `import "./cities.ts";\n${plusCode}`;
  writeFileSync(join(dir, "index.react.tsx"), entry);
  const { problems } = await findPlusCode(app);
  expect(problems).toEqual(["code.html has code of steps/saved (cities.ts)"]);
});

test("finds a private line before many lines of a free example", async () => {
  const items = Array.from({ length: 200 }, (_, i) => `  "City ${i} of 200",`);
  const createCode = (lines: string[]) =>
    `const cities = [\n${lines.join("\n")}\n];
window.name = cities.join();
export default function Example() {}
`;
  const code = createCode(items.toSpliced(50, 0, "  getSavedCity(),"));
  const app = createApp({ "code.html": highlight(code, "tsx").html });
  const dir = join(app.srcDir, "recipes/steps");
  writeFileSync(join(dir, "index.react.tsx"), createCode(items));
  writeFileSync(join(dir, "saved/index.react.tsx"), code);
  const { problems } = await findPlusCode(app);
  expect(problems).toEqual(["code.html has code of steps/saved (index.tsx)"]);
});

test("finds a page for the code of a Plus example", async () => {
  const page = "partials/react/previews/steps/saved/index.tsx/index.html";
  const { problems } = await findPlusCode(createApp({ [page]: "" }));
  expect(problems).toEqual([
    `${page} is a page with the code of a Plus example`,
  ]);
});

test("allows the code of a free example, and the live preview", async () => {
  const app = createApp({
    // It has the same imports as the Plus example.
    "free.html": highlight(freeCode, "tsx").html,
    // The site shows other paths than the source has.
    "shown.html": highlight(
      freeCode.replace(
        "@ariakit/ui/components/button.ariakit.react",
        "./ui/button.tsx",
      ),
      "tsx",
    ).html,
    "helper.html": highlight(helperCode, "ts").html,
    "preview.js": `function a({children:b}){return c("ol",{className:"flex gap-4",children:b})}`,
    "preview.html": `<ol class="flex gap-4"><li><button>Step 1 &amp; more</button></li></ol>`,
  });
  expect(await findPlusCode(app)).toEqual({ examples: 1, problems: [] });
});

test("allows code that a Plus example shows as its content", async () => {
  const content = `import { Button } from "./ui/button.tsx";
import { Dialog } from "./ui/dialog.tsx";
import { Menu } from "./ui/menu.tsx";`;
  const app = createApp({ "preview.js": `var a=${JSON.stringify(content)}` });
  const file = join(app.srcDir, "recipes/steps/saved/index.react.tsx");
  writeFileSync(file, `${plusCode}\nexport const content = \`${content}\`;\n`);
  expect(await findPlusCode(app)).toEqual({ examples: 1, problems: [] });
});

test("allows the code after the end of a comment", async () => {
  const items = `const items = ["one step of the list", "two steps of the list"];
const others = ["three steps of the list", "four steps of the list"];`;
  const app = createApp({ "live.js": items });
  const file = join(app.srcDir, "recipes/steps/saved/index.react.tsx");
  writeFileSync(file, `/**\n * The steps.\n */\n${items}\n${plusCode}`);
  const { problems } = await findPlusCode(app);
  expect(problems).toEqual([]);
});

test("allows code that an example shows and also uses", async () => {
  const shown = `<Steps className="flex gap-4" aria-label="The steps of the person">
  <li>The first step of the person</li>
</Steps>`;
  const app = createApp({ "live.js": JSON.stringify({ code: shown }) });
  const file = join(app.srcDir, "recipes/steps/saved/index.react.tsx");
  const element = `export const steps = (\n${shown}\n);`;
  const code = `export const code = ${JSON.stringify(shown)};`;
  writeFileSync(file, `${plusCode}\n${element}`);
  const { problems } = await findPlusCode(app);
  expect(problems).toEqual(["live.js has code of steps/saved (index.tsx)"]);
  writeFileSync(file, `${plusCode}\n${code}\n${element}`);
  expect((await findPlusCode(app)).problems).toEqual([]);
});

test("finds the code of a component that is not minified", async () => {
  const code = `// It has to let nobody read the function that counts the steps.
const meterSteps = 4;
const unusedMeterStep = 9;
function getMeterStep(value: number) {
  return Math.round(value * meterSteps);
}
export function MeterTrack({ value }: { value: number }) {
  return getMeterStep(value);
}
`;
  const app = createApp({
    // A bundler takes out the types, the comments, and what nothing uses, and
    // it adds a number to a second name.
    "server/meter.mjs": `const url = "https://example.com"; const meterSteps = 4;
function getMeterStep$1(value) {}
function MeterTrack({ value }) {}
`,
    "server/minified.mjs":
      "const e=4;function t(t){return Math.round(t*e)}function n({value:e}){return t(e)}",
  });
  const uiDir = join(app.srcDir, "plus/ui");
  mkdirSync(uiDir, { recursive: true });
  writeFileSync(join(uiDir, "meter.ts"), code);
  const { problems } = await findPlusCode(app);
  expect(problems).toEqual([
    "server/meter.mjs has the names of ui (meter.ts), so it is not minified",
  ]);
});

test("does not pass without a build", async () => {
  const app = createApp({});
  const params = { ...app, buildDir: join(app.buildDir, "missing") };
  await expect(findPlusCode(params)).rejects.toThrow("There is no build");
});

test("the source of a Plus example has the number of its lines only", async () => {
  const { srcDir } = createApp({});
  const { load } = sourcePlugin([
    { kind: "recipes", dir: join(srcDir, "recipes"), metadataRequired: true },
  ]);
  if (typeof load !== "function") throw new TypeError("Expected a function");
  const loadSource = (path: string) => {
    const id = join(srcDir, "recipes/steps", path, "index.react.tsx?source");
    const context = {
      addWatchFile() {},
      resolve: (path: string, importer: string) => ({
        id: join(dirname(importer), path),
      }),
    };
    return Reflect.apply(load, context, [id]);
  };
  const free = await loadSource("");
  expect(free).toContain("setStep(getNextStep(step, 9))");
  const plus = await loadSource("saved");
  expect(plus).toContain('"index.tsx"');
  expect(plus).toContain('"code":""');
  expect(plus).toContain(
    `"plusLines":${plusCode.trimEnd().split("\n").length}`,
  );
  expect(plus).not.toContain("setStep");
  expect(plus).not.toContain("StepsProps");
});
