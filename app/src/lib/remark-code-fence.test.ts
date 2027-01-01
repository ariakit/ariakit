/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { unified } from "@astrojs/markdown-remark";
import { expect, test } from "vitest";
import type { RemarkCodeFencesOptions } from "./remark-code-fence.server.ts";
import { remarkCodeFences } from "./remark-code-fence.server.ts";

// Compiles the MDX through the processor that the app uses for content.
async function compile(
  content: string,
  filePath = "/app/guide.mdx",
  options: RemarkCodeFencesOptions = {},
) {
  const processor = unified({
    remarkPlugins: [[remarkCodeFences, options]],
  });
  const renderer = await processor.createMdxRenderer?.({}, { optimize: false });
  if (!renderer) throw new Error("The processor renders no MDX");
  const { code } = await renderer.process(content, filePath, {});
  return code;
}

function count(code: string, text: string) {
  return code.split(text).length - 1;
}

test("renders a fence as a code fence island with highlighted code", async () => {
  const code = await compile(`
Text

\`\`\`counter.tsx {1} "count"
const count = 1;
\`\`\`
`);
  expect(code).toContain(
    'import {CodeFence} from "#app/components/code-fence.react.tsx";',
  );
  expect(code).toContain('"client:visible": true');
  expect(code).toContain(
    '"client:component-path": "#app/components/code-fence.react.tsx"',
  );
  expect(code).toContain('kind: "code"');
  expect(code).toContain('"title": "counter.tsx"');
  expect(code).toContain('"text": "const count = 1;"');
  // The marks start with their marker classes, then the style recipe classes.
  expect(code).toContain('class=\\"line highlighted ');
  expect(code).toContain('class=\\"highlighted-word ');
  expect(code).not.toContain("_components.pre");
});

test("marks the line of a quoted text that is a complete line", async () => {
  const code = await compile(`
\`\`\`tsx "modal={false}"
<Dialog
  modal={false}
/>
\`\`\`
`);
  expect(code).toContain('class=\\"line highlighted ');
  expect(code).not.toContain("highlighted-word");
});

/** Returns the text of each code block of a compiled page. */
function getCodeTexts(code: string): string[] {
  const texts = code.matchAll(/"text": ("(?:\\.|[^"\\])*")/g);
  return Array.from(texts, ([, text = ""]) => JSON.parse(text));
}

// The formatter ends JSX after another statement with a semicolon, and adds it
// again when it is not in the page.
test("drops the semicolon after the elements that end a fence", async () => {
  const code = await compile(`
\`\`\`tsx
const [agreed, setAgreed] = useState(false);

<label>I agree</label>;
\`\`\`

Text

\`\`\`avatar.jsx
const size = 1;

<Avatar size={size} />;
\`\`\`

Text

\`\`\`tsx
const name = "Kai";

<>{name}</>;
\`\`\`
`);
  expect(getCodeTexts(code)).toEqual([
    "const [agreed, setAgreed] = useState(false);\n\n<label>I agree</label>",
    "const size = 1;\n\n<Avatar size={size} />",
    'const name = "Kai";\n\n<>{name}</>',
  ]);
});

test("keeps the semicolon after other statements that end a fence", async () => {
  const code = await compile(`
\`\`\`tsx
const label = <label>I agree</label>;
\`\`\`

Text

\`\`\`tsx
items.map((item) => (
  <li>{item}</li>
));
\`\`\`

Text

\`\`\`ts
const total = a > b;
\`\`\`

Text

\`\`\`tsx
<Avatar />; // <img />;
\`\`\`
`);
  expect(getCodeTexts(code)).toEqual([
    "const label = <label>I agree</label>;",
    "items.map((item) => (\n  <li>{item}</li>\n));",
    "const total = a > b;",
    "<Avatar />; // <img />;",
  ]);
});

test("joins adjacent tab fences until another node", async () => {
  const code = await compile(`
\`\`\`toggle.tsx tab
export function Toggle() {}
\`\`\`

\`\`\`toggle.css tab
.toggle {}
\`\`\`

\`\`\`text
plain
\`\`\`

\`\`\`toggle.tsx tab
export function Toggle() {}
\`\`\`
`);
  expect(count(code, 'kind: "tabs"')).toBe(2);
  expect(count(code, 'kind: "code"')).toBe(1);
  expect(count(code, '"title": "toggle.tsx"')).toBe(2);
  expect(count(code, '"title": "toggle.css"')).toBe(1);
});

test("renders an install fence with a tab for each package manager", async () => {
  const code = await compile(`
\`\`\`sh install
npm install @ariakit/react
\`\`\`
`);
  expect(code).toContain('kind: "install"');
  for (const command of [
    "npm install @ariakit/react",
    "pnpm add @ariakit/react",
    "yarn add @ariakit/react",
    "bun add @ariakit/react",
  ]) {
    expect(code).toContain(`"text": "${command}"`);
  }
});

test("highlights markdown and diff fences", async () => {
  const code = await compile(`
\`\`\`md
# Title
\`\`\`

\`\`\`diff
- old
+ new
\`\`\`
`);
  expect(count(code, "--shiki-light")).toBeGreaterThan(2);
});

test("leaves plain Markdown files alone", async () => {
  const code = await compile("```tsx\nconst a = 1;\n```", "/app/readme.md");
  expect(code).not.toContain("CodeFence");
});

test("stops the build with the file and line of each mistake", async () => {
  await expect(
    compile(`
Text

\`\`\`tsx showLineNumbers
const a = 1;
\`\`\`

\`\`\`a.tsx tab
a
\`\`\`
\`\`\`a.tsx tab
b
\`\`\`
`),
  ).rejects.toThrow(
    [
      "Fix these code fences:",
      "/app/guide.mdx:4: showLineNumbers isn't an option. Write lineNumbers.",
      "/app/guide.mdx:11: The tab group has two a.tsx tabs. Write text between the fences to start a new group, or rename one.",
    ].join("\n"),
  );
});

test("reports a tab group with different maxLines", async () => {
  await expect(
    compile(`
\`\`\`a.tsx tab maxLines=2
a
\`\`\`
\`\`\`b.tsx tab maxLines=3
b
\`\`\`
`),
  ).rejects.toThrow(/guide\.mdx:2: The tabs of a group set different maxLines/);
});

test("puts body text in Prose and top-level fences in popouts", async () => {
  // A popout band holds the parts: a Prose, a popout with the first fence, and
  // a Prose with the list, whose fence stays in the text column.
  const code = await compile(
    `
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";

## Usage

Press <Kbd>K</Kbd>.

\`\`\`tsx
const a = 1;
\`\`\`

- A list with a fence

  \`\`\`tsx
  const b = 2;
  \`\`\`
`,
    "/app/guide.mdx",
    { isBodyContent: () => true },
  );
  expect(code).toContain(
    'import {Prose as CodeFenceProse} from "@ariakit/ui/components/prose.ariakit.react";',
  );
  expect(code).toContain(
    'import {ShellPopout as CodeFencePopout} from "@ariakit/ui/components/shell.ariakit.react";',
  );
  const parts = code.match(
    /_jsxs?\((CodeFenceProse|CodeFencePopout|CodeFence)\b/g,
  );
  expect(parts).toEqual([
    "_jsxs(CodeFencePopout",
    "_jsxs(CodeFenceProse",
    "_jsx(CodeFencePopout",
    "_jsx(CodeFence",
    "_jsx(CodeFenceProse",
    "_jsx(CodeFence",
  ]);
});

test("puts the popout components of body content in popouts", async () => {
  // A written card keeps its other children, such as a real example, and the
  // fence in the card renders as a code fence and stays in the card.
  const code = await compile(
    `
import RealExample from "./real/index.react.tsx";

Text

<ExampleCard>
  <RealExample slot="preview" />

\`\`\`html
<p>Hi</p>
\`\`\`

</ExampleCard>

<Callout>Note</Callout>
`,
    "/app/guide.mdx",
    { isBodyContent: () => true, popouts: ["ExampleCard"] },
  );
  expect(code).toContain(
    'import {ShellPopout as CodeFencePopout} from "@ariakit/ui/components/shell.ariakit.react";',
  );
  // The content has no feature, so it doesn't use a feature band.
  expect(code).not.toContain("ShellFeature");
  expect(code).toContain('slot: "preview"');
  const parts = code.match(
    /_jsxs?\((CodeFenceProse|CodeFencePopout|CodeFenceFeature|CodeFence|ExampleCard|RealExample|Callout)\b/g,
  );
  // The card spans the popout column, like a fence.
  expect(parts).toEqual([
    "_jsxs(CodeFencePopout",
    "_jsx(CodeFenceProse",
    "_jsx(CodeFencePopout",
    "_jsxs(ExampleCard",
    "_jsx(RealExample",
    "_jsx(CodeFence",
    "_jsx(CodeFenceProse",
    "_jsx(Callout",
  ]);
});

test("puts the components that a feature pattern matches in a ShellFeature", async () => {
  const code = await compile(
    `
import RadiusFigure from "./radius/index.react.tsx";

Text

<RadiusFigure client:visible />

<Callout>Note</Callout>
`,
    "/app/guide.mdx",
    { isBodyContent: () => true, features: [/Figure$/] },
  );
  const parts = code.match(
    /_jsxs?\((CodeFenceProse|CodeFenceFeature|RadiusFigure|Callout)\b/g,
  );
  // The figure gets a band of its own, and the callout stays in the text.
  expect(parts).toEqual([
    "_jsxs(CodeFenceFeature",
    "_jsx(CodeFenceProse",
    "_jsx(CodeFenceFeature",
    "_jsx(RadiusFigure",
    "_jsx(CodeFenceProse",
    "_jsx(Callout",
  ]);
});

test("puts the components that a spread pattern matches in a ShellFull", async () => {
  const code = await compile(
    `
import RowSpread from "./row/index.react.tsx";

Text

<RowSpread client:visible />
`,
    "/app/guide.mdx",
    { isBodyContent: () => true, spreads: [/Spread$/] },
  );
  const parts = code.match(/_jsxs?\((CodeFence\w+|RowSpread)\b/g);
  // The band around the parts is full too, because a part can't be wider.
  expect(parts).toEqual([
    "_jsxs(CodeFenceFull",
    "_jsx(CodeFenceProse",
    "_jsx(CodeFenceFull",
    "_jsx(RowSpread",
  ]);
  expect(code).not.toContain("CodeFencePopout");
});

test("puts body content without fences in one Prose", async () => {
  const code = await compile("## Usage\n\nText", "/app/guide.mdx", {
    isBodyContent: () => true,
  });
  const parts = code.match(/_jsxs?\((CodeFenceProse|CodeFencePopout)\b/g);
  expect(parts).toEqual(["_jsx(CodeFencePopout", "_jsxs(CodeFenceProse"]);
  expect(code).not.toContain("code-fence.react.tsx");
});

test("imports its components under names that the file doesn't declare", async () => {
  const code = await compile(
    `
import { CodeFence } from "./code-fence.tsx";
import CodeFenceProse from "./prose.tsx";
export const { popout: [CodeFencePopout] } = { popout: ["popout"] };

Text

\`\`\`tsx
const a = 1;
\`\`\`
`,
    "/app/guide.mdx",
    { isBodyContent: () => true },
  );
  expect(code).toContain(
    'import {CodeFence as CodeFence2} from "#app/components/code-fence.react.tsx";',
  );
  expect(code).toContain(
    'import {Prose as CodeFenceProse2} from "@ariakit/ui/components/prose.ariakit.react";',
  );
  expect(code).toContain(
    'import {ShellPopout as CodeFencePopout2} from "@ariakit/ui/components/shell.ariakit.react";',
  );
  // The island and both wrappers render the imported components, not the
  // bindings of the file.
  const parts = code.match(/_jsxs?\((CodeFence\w*)\b/g);
  expect(parts).toEqual([
    "_jsxs(CodeFencePopout2",
    "_jsx(CodeFenceProse2",
    "_jsx(CodeFencePopout2",
    "_jsx(CodeFence2",
  ]);
  expect(code).toContain('"client:component-export": "CodeFence"');
});

test("names untitled code that scrolls", async () => {
  const code = await compile(`
\`\`\`css
.a {}
\`\`\`

\`\`\`text wrap
A long prompt
\`\`\`

\`\`\`a.css
.b {}
\`\`\`
`);
  // Only the first block has a scroll area that no title names.
  expect(code.match(/"label": "[^"]*"/g)).toEqual(['"label": "CSS code"']);
});

test("keeps the import name beside a named default export", async () => {
  // MDX compiles the default export to a function expression, whose name binds
  // only inside the function, so the import name stays free.
  const code = await compile(`
export default function CodeFence({ children }) {
  return children;
}

\`\`\`tsx
const a = 1;
\`\`\`
`);
  expect(code).toContain(
    'import {CodeFence} from "#app/components/code-fence.react.tsx";',
  );
  expect(code).toContain("const MDXLayout = function CodeFence(");
});
