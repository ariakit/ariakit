import { resolve } from "node:path";
import matter from "gray-matter";
import { expect, test } from "vitest";
import { getExampleDeps } from "./get-example-deps.js";
import {
  createReferencePageContent,
  getPageContent,
} from "./get-page-content.js";
import { getPageEntryFiles } from "./get-page-entry-files.js";
import type { Reference, ReferenceProp } from "./types.ts";

const examples = resolve(import.meta.dirname, "../../examples");

test("discovers standalone Solid examples with a searchable title and source", () => {
  const file = resolve(examples, "disclosure/index.solid.tsx");
  expect(getPageEntryFiles(examples)).toContain(file);
  const { data, content } = matter(getPageContent(file));
  expect(content).toContain("# Disclosure (Solid 2)");
  expect(data.tags).toContain("Solid 2");
  expect(content).toContain("@ariakit/solid");
  expect(content).toContain('href="./index.solid.tsx"');
  const { dependencies } = getExampleDeps(file);
  expect(dependencies).toHaveProperty("solid-js");
  expect(dependencies).toHaveProperty("@solidjs/web");
  expect(dependencies).not.toHaveProperty("react");
  expect(dependencies).not.toHaveProperty("react-dom");
});

test("keeps access settings without including the React example guide", () => {
  const file = resolve(examples, "disclosure-animated/index.solid.tsx");
  const { data, content } = matter(getPageContent(file));
  expect(content).toContain("# Animated Disclosure (Solid 2)");
  expect(data.tags).toContain("Plus");
  expect(content).not.toMatch(/index\.react|\/reference\//);
  expect(content).toContain('href="./index.solid.tsx"');
});

function createProp(name: string, deprecated: boolean): ReferenceProp {
  return {
    name,
    type: "unknown",
    description: `${name} description.`,
    optional: false,
    defaultValue: null,
    deprecated,
    examples: [],
  };
}

function getHeadingIndex(content: string, heading: string) {
  const index = content.indexOf(heading);
  expect(index).toBeGreaterThanOrEqual(0);
  return index;
}

test("sorts deprecated return props after active return props", () => {
  const reference: Reference = {
    filename: "form.ts",
    name: "useFormStore",
    description: "Creates a form store.",
    deprecated: false,
    examples: [],
    props: [],
    returnProps: [
      createProp("useValue", true),
      createProp("validate", false),
      createProp("useState", true),
      createProp("submit", false),
    ],
  };

  const content = createReferencePageContent(reference);
  const returnProps = content.slice(
    getHeadingIndex(content, "## Return Props"),
  );

  const submitIndex = getHeadingIndex(returnProps, "### `submit`");
  const validateIndex = getHeadingIndex(returnProps, "### `validate`");
  const useStateIndex = getHeadingIndex(returnProps, "### ~`useState`~");
  const useValueIndex = getHeadingIndex(returnProps, "### ~`useValue`~");

  expect(submitIndex).toBeLessThan(validateIndex);
  expect(validateIndex).toBeLessThan(useStateIndex);
  expect(useStateIndex).toBeLessThan(useValueIndex);
});
