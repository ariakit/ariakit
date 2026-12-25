import { expect, test } from "vitest";
import { getDocsText, getSourceText } from "./docs-text.ts";
import type { GetDocsTextParams } from "./docs-text.ts";
import { getVersion } from "./test-utils/fixtures.ts";

test("a fence is longer than the ones in the source", () => {
  expect(getSourceText({ "a.tsx": "a\n", "b.ts": "const text = `````;\n" }))
    .toBe(`### a.tsx

\`\`\`tsx
a
\`\`\`

### b.ts

\`\`\`\`\`\`ts
const text = \`\`\`\`\`;
\`\`\`\`\`\``);
});

const { manifest } = getVersion("2026-12-15");

// An example with a file that its component does not bring.
const value: GetDocsTextParams["value"] = {
  version: manifest.version,
  latest: manifest.version,
  name: "code-block",
  docs: "# Code block",
  source: { "code-block.tsx": "" },
  components: ["ui/code-block"],
  packages: {},
};

function getHint(params: Partial<GetDocsTextParams>) {
  return getDocsText({ value, manifest, found: {}, ...params })
    .split("\n\n---\n\n")
    .at(-1);
}

test("a file that no component brings is missing for an example to read", () => {
  const item = manifest.items["code-block"];
  if (!item) throw new Error("There is no code-block");
  const readOnly = "This is only to read.";
  const items = { ...manifest.items, "code-block": { ...item, readOnly } };
  expect(getHint({ manifest: { ...manifest, items } })).toBe(
    `${readOnly} The command add does not bring utils/highlight.server.ts, so write your own. Add the UI components with: npx ariakit@latest add ui/code-block`,
  );
});

test("without the source, add cannot bring the example", () => {
  expect(getHint({})).toContain("add code-block");
  expect(getHint({ value: { ...value, source: null } })).toBe(
    "Add the UI components with: npx ariakit@latest add ui/code-block",
  );
  const other = { ...value, source: null, components: [] };
  expect(getDocsText({ value: other, manifest, found: {} })).toBe(
    "# Code block\n\nThe source of this example needs Ariakit Plus.",
  );
});
