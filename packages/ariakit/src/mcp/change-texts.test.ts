import { describe, expect, test } from "vitest";
import type { Plan } from "../protocol.ts";
import { BETA_NOTICE } from "../protocol.ts";
import { getAddText } from "./change-texts.ts";
import type { ErrorResult } from "./error-texts.ts";
import { getErrorText } from "./error-texts.ts";
import { getByteLength, MAX_ANSWER_BYTES } from "./pages.ts";
import { getTestPlan } from "./test-plan.ts";

const install: Plan["install"] = {
  manager: "pnpm",
  commands: [
    'pnpm add "@ariakit/react@^0.4.45" "clava@^0.7.5"',
    'pnpm add -D "@ariakit/tailwind@^0.3.0"',
  ],
};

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
    const plan = getTestPlan({ install });
    expect(getAddText(plan, BETA_NOTICE)).toMatchInlineSnapshot(`
      "Added ui/button to /Users/ada/shop (Ariakit 2026-12-15, license: MIT).

      New files:
      src/components/ui/button.tsx
      src/components/ui/index.css
      ariakit.json

      Changed files:
      src/index.css

      Now install the npm packages. Run this in /Users/ada/shop:
      pnpm add "@ariakit/react@^0.4.45" "clava@^0.7.5"
      pnpm add -D "@ariakit/tailwind@^0.3.0"

      For another brand color, set --color-brand in src/index.css, after the import of the Ariakit styles. Do not change the Ariakit files for it.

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
      notes: [
        {
          code: "FOLDER",
          message: "Our files go into ariakit, because ui has a button.tsx.",
        },
      ],
    });
    expect(getAddText(plan)).toMatchInlineSnapshot(`
      "Added ui/separator and the components of dialog to /Users/ada/shop (Ariakit 2026-12-15, license: MIT).

      Our files go into ariakit, because ui has a button.tsx.

      New files:
      src/components/ui/button.tsx
      src/components/ui/index.css
      ariakit.json

      Changed files:
      src/index.css

      Files that were there, and did not change:
      src/components/ui/button.tsx

      This tool does not write the file of an example, because an example is for you to read. Write your own component from it: read({ "name": "dialog", "part": "source", "project": "/Users/ada/shop" })"
    `);
  });

  test("nothing to add", () => {
    const plan = getTestPlan({ write: [] });
    expect(getAddText(plan)).toMatchInlineSnapshot(
      `"Nothing to add. /Users/ada/shop has ui/button already (Ariakit 2026-12-15)."`,
    );
    const items: Plan["items"] = [{ name: "dialog", license: "MIT" }];
    const examplePlan = getTestPlan({ write: [], items, install });
    expect(getAddText(examplePlan)).toMatchInlineSnapshot(`
      "Nothing to add. /Users/ada/shop has the components of dialog already (Ariakit 2026-12-15).

      Some npm packages are missing. Run this in /Users/ada/shop:
      pnpm add "@ariakit/react@^0.4.45" "clava@^0.7.5"
      pnpm add -D "@ariakit/tailwind@^0.3.0"

      This tool does not write the file of an example, because an example is for you to read. Write your own component from it: read({ "name": "dialog", "part": "source", "project": "/Users/ada/shop" })"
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
    expect(text).toContain("\nDo the same for: dialog/example-1, dialog/ex");
  });

  test("too many files for one answer", () => {
    const text = getAddText(getTestPlan({ write: manyFiles, install }));
    expectFullAnswer(text);
    expect(text).toContain("There are more files than one answer can have.");
    expect(text).toContain("Now install the npm packages.");
  });
});

describe("the errors", () => {
  const project = "/Users/ada/shop";

  const errors: ErrorResult[] = [
    {
      ok: false,
      code: "CSS",
      message:
        "More than one stylesheet imports Tailwind CSS: src/app.css, src/admin.css.",
      data: { found: ["src/app.css", "src/admin.css"] },
    },
    {
      ok: false,
      code: "CSS",
      message: "No stylesheet imports Tailwind CSS.",
      data: { found: [] },
    },
    {
      ok: false,
      code: "CSS",
      message:
        "The path of the stylesheet has a character that is not allowed: src/ada's/app.css",
      data: { found: ["src/ada's/app.css"] },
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
      message: "This project has no Tailwind CSS.",
      data: {
        missing: ["tailwindcss@^4.1.0"],
        url: "https://tailwindcss.com/docs/installation/using-vite",
      },
    },
    {
      ok: false,
      code: "REQUIREMENT",
      message: "This project has React 18.3.1.",
      data: { missing: ["react@^19.0.0", "react-dom@^19.0.0"] },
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
      code: "PACKAGES",
      message: "@ariakit/react 0.4.20 is too old.",
      data: getTestPlan({ install }),
    },
    {
      ok: false,
      code: "PACKAGES",
      message: "react 19.0.0 is too old.",
      data: getTestPlan(),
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
      More than one stylesheet imports Tailwind CSS: src/app.css, src/admin.css.
      This tool changed nothing.
      Find out which one the app loads. Then call add again with the same inputs, and with that path as "css".

      CSS
      No stylesheet imports Tailwind CSS.
      This tool changed nothing.
      Tailwind CSS needs a stylesheet with @import "tailwindcss" that the app loads. Then call add again.

      CSS
      The path of the stylesheet has a character that is not allowed: src/ada's/app.css
      This tool changed nothing.
      Find out which one the app loads. Then call add again with the same inputs, and with that path as "css". If the path has a quote or a backslash, ask the user to rename it first.

      REQUEST
      This example is a folder of pages, so read it and write your own.
      This tool changed nothing.
      Follow this message. Call this tool again only with other inputs.

      REQUIREMENT
      This project has no Tailwind CSS.
      This tool changed nothing.
      The project needs: tailwindcss@^4.1.0. Ask the user before you change this. The guide of Tailwind CSS: https://tailwindcss.com/docs/installation/using-vite

      REQUIREMENT
      This project has React 18.3.1.
      This tool changed nothing.
      The project needs: react@^19.0.0, react-dom@^19.0.0. Ask the user before you change this.

      EXISTS
      These files are in the way of ours: src/components/ui/button.tsx.
      This tool changed nothing.
      Do not delete these files. Before the first add, you can call add again with other "folders". After it, ask the user to move the files.

      PACKAGES
      @ariakit/react 0.4.20 is too old.
      This tool changed nothing.
      A newer version can change the app, so ask the user first. Then run this in /Users/ada/shop, and call this tool again:
      pnpm add "@ariakit/react@^0.4.45" "clava@^0.7.5"
      pnpm add -D "@ariakit/tailwind@^0.3.0"

      PACKAGES
      react 19.0.0 is too old.
      This tool changed nothing.
      Ask the user to update these packages.

      NEEDS_UPDATE
      ui/button-group is new in 2026-12-15.
      This tool changed nothing.
      First ask the user to run this in the terminal, which updates the project: npx ariakit@beta update --cwd /Users/ada/shop
      Then call this tool again.

      CONFIG
      ariakit.json has another stylesheet.
      This tool changed nothing.
      Look at the ariakit.json of the project. After the first add, call add without "css" and "folders".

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
    expect(text).toContain("Do not delete these files.");
  });
});
