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
  const files = { ...manifest.files };
  const info = files["components/button.tsx"];
  if (!info) throw new Error("There is no ui/button");
  files["components/button.tsx"] = { ...info, license: "Ariakit Plus" };
  // The person cannot add this component either.
  expect(
    getHint({
      manifest: { ...manifest, files },
      value: {
        ...value,
        source: null,
        components: ["ui/button", "ui/dialog"],
      },
    }),
  ).toBe("Add the UI components with: npx ariakit@latest add ui/dialog");
  const component = { ...value, name: "ui/button", source: null };
  expect(getDocsText({ value: component, manifest, found: {} })).toMatch(
    /The source of this component needs Ariakit Plus\.(?![\s\S]*Add it with)/,
  );
  const other = { ...value, source: null, components: [] };
  expect(getDocsText({ value: other, manifest, found: {} })).toBe(
    "# Code block\n\nThe source of this example needs Ariakit Plus.",
  );
});
