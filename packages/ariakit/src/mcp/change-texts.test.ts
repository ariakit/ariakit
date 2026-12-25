import { describe, expect, test } from "vitest";
import type { Failure } from "../api.ts";
import type { Plan } from "../protocol.ts";
import { BETA_NOTICE } from "../protocol.ts";
import { getAddText } from "./change-texts.ts";
import { getErrorText } from "./error-texts.ts";
import { getByteLength, MAX_ANSWER_BYTES } from "./pages.ts";
import { getTestPlan } from "./test-plan.ts";

/** More files than one answer can have. */
const manyFiles: Plan["write"] = Array.from({ length: 900 }, (_, i) => ({
  path: `src/components/ui/component-${i}.tsx`,
  text: "",
  before: null,
}));

function expectFullAnswer(text: string) {
  expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
  expect(getByteLength(text)).toBeGreaterThan(MAX_ANSWER_BYTES - 200);
}

describe("add", () => {
  test("a component in a new project", () => {
    expect(getAddText(getTestPlan(), BETA_NOTICE)).toMatchInlineSnapshot(`
      "Added ui/button to /projects/shop (Ariakit 2026-12-15).

      New files:
      src/components/ui/button.tsx
      src/components/ui/index.css
      ariakit.json

      Changed files:
      src/index.css

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      For another brand color, set --color-brand in src/index.css.

      The MCP server is free during the beta. From 3.0.0 on, it needs Ariakit Plus."
    `);
  });

  test("an example, and a component that was there", () => {
    const plan = getTestPlan({
      items: [
        { name: "ui/separator", license: "MIT" },
        {
          name: "dialog",
          license: "MIT",
          url: "https://next.ariakit.com/react/recipes/dialog/",
        },
      ],
      // Not the first `add`.
      from: "2026-12-15",
      kept: ["src/components/ui/button.tsx"],
    });
    expect(getAddText(plan)).toMatchInlineSnapshot(`
      "Added ui/separator and the components of dialog to /projects/shop (Ariakit 2026-12-15).

      New files:
      src/components/ui/button.tsx
      src/components/ui/index.css
      ariakit.json

      Changed files:
      src/index.css

      Files that were there, and did not change:
      src/components/ui/button.tsx

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      The example is only to read: read({ "name": "dialog", "part": "source", "project": "/projects/shop" })"
    `);
  });

  test("nothing to add", () => {
    const plan = getTestPlan({ write: [] });
    expect(getAddText(plan)).toMatchInlineSnapshot(
      `
      "Nothing to add. /projects/shop has ui/button already (Ariakit 2026-12-15).

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5"
    `,
    );
    const items: Plan["items"] = [{ name: "dialog", license: "MIT" }];
    const examplePlan = getTestPlan({ write: [], items });
    expect(getAddText(examplePlan)).toMatchInlineSnapshot(`
      "Nothing to add. /projects/shop has the components of dialog already (Ariakit 2026-12-15).

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      The example is only to read: read({ "name": "dialog", "part": "source", "project": "/projects/shop" })"
    `);
  });

  test("many examples", () => {
    const items: Plan["items"] = Array.from({ length: 100 }, (_, i) => ({
      name: `dialog/example-${i}`,
      license: "MIT",
    }));
    const project = `/${"a".repeat(999)}`;
    const text = getAddText(getTestPlan({ project, write: [], items }));
    expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
    expect(text).toContain("\nThe other examples: dialog/example-1, dialog/ex");
  });

  test("too many files for one answer", () => {
    const text = getAddText(getTestPlan({ write: manyFiles }));
    expectFullAnswer(text);
    expect(text).toContain("There are more files than one answer can have.");
    expect(text).toContain("The files need these npm packages: react@>=19");
  });
});

describe("the errors", () => {
  const project = "/projects/shop";

  const errors: Failure[] = [
    {
      ok: false,
      code: "CSS",
      message: "There is no file src/app.css in the project.",
      data: { found: [] },
    },
    {
      ok: false,
      code: "REQUEST",
      message:
        "This example is a folder of pages, so read it and write your own.",
    },
    {
      ok: false,
      code: "REQUIREMENT",
      message:
        "src/index.css gives the classes of Tailwind CSS a prefix, and our files have none.",
      data: { missing: ["tailwindcss without a prefix"] },
    },
    {
      ok: false,
      code: "EXISTS",
      message:
        "These files are in the way of ours: src/components/ui/button.tsx.",
      data: { paths: ["src/components/ui/button.tsx"] },
    },
    {
      ok: false,
      code: "NEEDS_UPDATE",
      message: "ui/button-group is new in 2026-12-15.",
      data: { names: ["ui/button-group"], since: "2026-12-15" },
    },
    {
      ok: false,
      code: "CONFIG",
      message: "ariakit.json has another stylesheet.",
    },
    {
      ok: false,
      code: "VERSION",
      message: "The version 2020-01-01 does not exist.",
    },
    {
      ok: false,
      code: "CHANGED",
      message: "src/index.css changed in the meantime, so nothing was written.",
    },
    {
      ok: false,
      code: "BUSY",
      message: "Another program changes this project right now.",
    },
    {
      ok: false,
      code: "WRITE",
      message: "Cannot write src/index.css (EACCES).",
    },
  ];

  test("each one says that nothing changed, and what to do next", () => {
    const texts = errors.map((result) => {
      const text = getErrorText({ result, tool: "add", project, now: 0 });
      return `${result.code}\n${text}\n`;
    });
    expect(texts.join("\n")).toMatchInlineSnapshot(`
      "CSS
      There is no file src/app.css in the project.
      This tool changed nothing.
      Call add again with another "css".

      REQUEST
      This example is a folder of pages, so read it and write your own.
      This tool changed nothing.
      Follow this message. Call this tool again only with other inputs.

      REQUIREMENT
      src/index.css gives the classes of Tailwind CSS a prefix, and our files have none.
      This tool changed nothing.
      Tell the user that the Ariakit components work only without a prefix.

      EXISTS
      These files are in the way of ours: src/components/ui/button.tsx.
      This tool changed nothing.
      This tool never replaces a file. Move or rename these files, or keep them and leave out this name.

      NEEDS_UPDATE
      ui/button-group is new in 2026-12-15.
      This tool changed nothing.
      First ask the user to run this in the terminal, which updates the project: npx ariakit@latest update --cwd /projects/shop
      Then call this tool again.

      CONFIG
      ariakit.json has another stylesheet.
      This tool changed nothing.
      Look at the ariakit.json of the project. After the first add, call add with only "names" and "project".

      VERSION
      The version 2020-01-01 does not exist.
      This tool changed nothing.
      Look at the version in the ariakit.json of the project.

      CHANGED
      src/index.css changed in the meantime, so nothing was written.
      Call this tool again.

      BUSY
      Another program changes this project right now.
      This tool changed nothing.
      Call this tool again in a few seconds.

      WRITE
      Cannot write src/index.css (EACCES).
      If files could not be put back, the message names them. Otherwise, this tool changed nothing. Ask the user to look at this. Then call this tool again.
      "
    `);
  });

  test("a message with many paths fits into one answer", () => {
    const paths = Array.from({ length: 900 }, (_, i) => `src/ui/file-${i}.tsx`);
    const message = `These files are in the way of ours: ${paths.join(", ")}.`;
    const text = getErrorText({
      result: { ok: false, code: "EXISTS", message, data: { paths } },
      tool: "add",
      project,
      now: 0,
    });
    expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
    expect(text).toContain(" (and more)\nThis tool changed nothing.\n");
    expect(text).toContain("\nThis tool never replaces a file. Move or rename");
  });
});
