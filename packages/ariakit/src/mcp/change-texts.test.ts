import { describe, expect, test } from "vitest";
import type { Failure } from "../api.ts";
import type { Conflict, Plan } from "../protocol.ts";
import { TEST_NOTICE } from "../test-utils/fixtures.ts";
import type { GetUpdateTextParams } from "./change-texts.ts";
import { getAddText, getUpdateText } from "./change-texts.ts";
import type { Tool } from "./error-texts.ts";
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
    expect(getAddText(getTestPlan(), TEST_NOTICE)).toMatchInlineSnapshot(`
      "Added ui/button to /projects/shop (Ariakit 2026-12-15).

      New files:
      src/components/ui/button.tsx
      src/components/ui/index.css
      ariakit.json

      Changed files:
      src/index.css

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      For another brand color, set --color-brand in src/index.css.

      Before you design or change a screen of this project, read the design rules once: guide({ "topic": "design" })

      This is a local version of Ariakit."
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
      "Added ui/separator and the UI components of dialog to /projects/shop (Ariakit 2026-12-15).

      New files:
      src/components/ui/button.tsx
      src/components/ui/index.css
      ariakit.json

      Changed files:
      src/index.css

      Files that were there, and did not change:
      src/components/ui/button.tsx

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      The example is only to read: read({ "name": "dialog", "part": "source", "project": "/projects/shop" })

      Before you design or change a screen of this project, read the design rules once: guide({ "topic": "design" })"
    `);
  });

  test("nothing to add", () => {
    const plan = getTestPlan({ write: [] });
    expect(getAddText(plan)).toMatchInlineSnapshot(
      `
      "Nothing to add. /projects/shop has ui/button already (Ariakit 2026-12-15).

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      Before you design or change a screen of this project, read the design rules once: guide({ "topic": "design" })"
    `,
    );
    const message = "ui/pattern needs Ariakit Plus, so it is left out.";
    const partialPlan = getTestPlan({
      write: [],
      notes: [{ code: "PLUS", message }],
    });
    expect(getAddText(partialPlan)).toContain(`\n\n${message}\n\n`);
    const items: Plan["items"] = [{ name: "dialog", license: "MIT" }];
    const examplePlan = getTestPlan({ write: [], items });
    expect(getAddText(examplePlan)).toMatchInlineSnapshot(`
      "Nothing to add. /projects/shop has the UI components of dialog already (Ariakit 2026-12-15).

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      The example is only to read: read({ "name": "dialog", "part": "source", "project": "/projects/shop" })

      Before you design or change a screen of this project, read the design rules once: guide({ "topic": "design" })"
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

describe("update", () => {
  const plan = getTestPlan({
    items: [],
    from: "2026-12-01",
    write: [
      { path: "src/components/ui/button-group.tsx", text: "", before: null },
      { path: "src/components/ui/button.tsx", text: "", before: "" },
      { path: "src/components/ui/ui.css", text: "", before: "" },
      { path: "ariakit.json", text: "", before: "" },
    ],
    remove: [{ path: "src/components/ui/edge.ts", before: "" }],
    kept: ["src/components/ui/ui.css"],
    notes: [
      {
        code: "MOVED",
        path: "src/components/ui/button.tsx",
        message:
          "ButtonGroup from src/components/ui/button.tsx is in src/components/ui/button-group.tsx now.",
      },
    ],
  });

  const getText = (options: Partial<GetUpdateTextParams>) =>
    getUpdateText({ plan, isApplied: false, choices: {}, ...options });

  test("a plan", () => {
    expect(getText({ notice: TEST_NOTICE })).toMatchInlineSnapshot(`
      "The plan for /projects/shop (Ariakit 2026-12-01 to 2026-12-15). Nothing changed yet.

      Deleted files:
      src/components/ui/edge.ts

      Files that keep the edits of the user:
      src/components/ui/ui.css

      ButtonGroup from src/components/ui/button.tsx is in src/components/ui/button-group.tsx now.

      New files:
      src/components/ui/button-group.tsx

      Changed files:
      src/components/ui/button.tsx
      src/components/ui/ui.css
      ariakit.json

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      Show this plan to the user. To write it: update({ "project": "/projects/shop", "version": "2026-12-15", "apply": true })

      This is a local version of Ariakit."
    `);
  });

  test("the call of a plan keeps the choices of the user", () => {
    const choices = { mine: ["src/components/ui/ui.css"], new: ["dialog.tsx"] };
    const text = getText({ choices });
    expect(text.split("\n").at(-1)).toMatchInlineSnapshot(
      `"Show this plan to the user. To write it: update({ "project": "/projects/shop", "version": "2026-12-15", "mine": ["src/components/ui/ui.css"], "new": ["dialog.tsx"], "apply": true })"`,
    );
  });

  test("a plan that is written", () => {
    expect(getText({ isApplied: true })).toMatchInlineSnapshot(`
      "Updated /projects/shop (Ariakit 2026-12-01 to 2026-12-15).

      Deleted files:
      src/components/ui/edge.ts

      Files that keep the edits of the user:
      src/components/ui/ui.css

      ButtonGroup from src/components/ui/button.tsx is in src/components/ui/button-group.tsx now.

      New files:
      src/components/ui/button-group.tsx

      Changed files:
      src/components/ui/button.tsx
      src/components/ui/ui.css
      ariakit.json

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      This tool changed only the Ariakit files. Other files can still use a name or a prop that is different now."
    `);
  });

  test("nothing to update", () => {
    const current = getTestPlan({ from: "2026-12-15", write: [] });
    const newest = { ...current, needs: {} };
    for (const isApplied of [true, false]) {
      expect(getText({ plan: newest, isApplied })).toBe(
        "Nothing to update. /projects/shop has Ariakit 2026-12-15.",
      );
    }
    expect(getText({ plan: { ...newest, latest: "2027-01-14" } })).toBe(
      'Nothing to update. /projects/shop has Ariakit 2026-12-15.\n\nFor the newest version, call update without "version".',
    );
    const message =
      "src/app.tsx imports Old, which the new version does not have.";
    const notes = [{ code: "GONE" as const, path: "src/app.tsx", message }];
    expect(getText({ plan: { ...newest, notes } })).toBe(
      `Nothing to update. /projects/shop has Ariakit 2026-12-15.\n\n${message}`,
    );
    expect(getText({ plan: current })).toMatchInlineSnapshot(`
      "Nothing to update. /projects/shop has Ariakit 2026-12-15.

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5"
    `);
  });

  // Such as a file that came back in an older version, after a merge in Git.
  test("a project with the newest version and an old file", () => {
    const newest = { ...plan, from: plan.to };
    const getHeader = (isApplied: boolean) =>
      getText({ plan: newest, isApplied }).split("\n")[0];
    expect(getHeader(false)).toBe(
      "The plan for /projects/shop (Ariakit 2026-12-15). Nothing changed yet.",
    );
    expect(getHeader(true)).toBe(
      "Updated /projects/shop (Ariakit 2026-12-15).",
    );
  });

  test("too many changes for one answer", () => {
    const write = Array.from({ length: 600 }, (_, i) => {
      const path = `src/components/ui/component-${i}.tsx`;
      return { path, text: "", before: null };
    });
    const choices = { new: ["src/components/ui/dialog.tsx"] };
    const getLongText = (isApplied: boolean) => {
      const longPlan = { ...plan, write };
      const text = getText({ plan: longPlan, isApplied, choices });
      expectFullAnswer(text);
      // What the user can lose is there, and the notes too. Git has the rest.
      expect(text).toContain(
        `Files that lose lines of the user, because of "new":
src/components/ui/dialog.tsx

Deleted files:
src/components/ui/edge.ts

Files that keep the edits of the user:
src/components/ui/ui.css

ButtonGroup from src/components/ui/button.tsx is in src/components/ui/button-group.tsx now.

New files:
src/components/ui/component-0.tsx
`,
      );
      return text;
    };
    expect(getLongText(false)).toContain(
      "\n\nThere are more changes than one answer can have. The user can see all of them in the terminal: npx ariakit@latest update --cwd /projects/shop --new src/components/ui/dialog.tsx --dry-run\n\n",
    );
    expect(getLongText(true)).toContain(
      "\n\nThere are more changes than one answer can have. Git shows all of them.\n\n",
    );
  });
});

describe("conflicts", () => {
  const conflicts: Conflict[] = [
    {
      path: "src/components/ui/ui.css",
      kind: "lines",
      parts: [
        {
          line: 12,
          mine: "--color-brand: #ff0066;\n",
          new: "--color-brand: oklch(56.7% 0.15 248);\n",
        },
        { line: 40, mine: ".mine {\n  color: red;\n}\n", new: "" },
      ],
    },
    {
      path: "src/components/ui/edge.ts",
      kind: "removed",
      to: ["utils/border.ts"],
      parts: [
        { line: 5, mine: `  class: "grid border border-current/20",`, new: "" },
        { line: 9, mine: "", new: "" },
      ],
    },
  ];

  const getResult = (plan: Partial<Plan>): Failure => ({
    ok: false,
    code: "CONFLICT",
    message: "2 files have lines that the user and Ariakit both changed.",
    data: getTestPlan({ from: "2026-12-01", conflicts, ...plan }),
  });

  test("the text has both sides, and the next call", () => {
    const text = getErrorText({
      result: getResult({}),
      tool: "update",
      now: 0,
      choices: { mine: ["src/components/ui/button.tsx"], new: [] },
    });
    expect(text).toMatchInlineSnapshot(`
      "2 files have lines that the user and Ariakit both changed.
      This tool changed nothing.

      src/components/ui/ui.css
      Line 12
      mine:
        --color-brand: #ff0066;
      new:
        --color-brand: oklch(56.7% 0.15 248);
      Line 40
      mine:
        .mine {
          color: red;
        }
      new: no lines

      src/components/ui/edge.ts
      The new version does not have this file, and the user changed it. Its code is in src/components/ui/utils/border.ts now. "mine" keeps the file, and "new" deletes it. The lines of the user:
      Line 5
          class: "grid border border-current/20",
      Line 9: no lines, or only empty ones

      Show the lines to the user, and ask which ones to keep in each file. Do not choose for the user, because "new" deletes the lines of the user.

      Then call update again. Add each file to "mine" to keep the lines of the user, or to "new" to take the new lines. When the user wants both, add the file to "mine", and write the new lines into it after the update.

      This call returns the plan, and changes nothing: update({ "project": "/projects/shop", "version": "2026-12-15", "mine": ["src/components/ui/button.tsx"] })"
    `);
  });

  test("a note says what a person needs for the choice", () => {
    const [conflict] = conflicts;
    const message =
      "Only the format of src/components/ui/ui.css seems to differ from our text, and this project has no formatter that we know.";
    const text = getErrorText({
      result: getResult({
        conflicts: conflicts.slice(0, 1),
        notes: [
          { code: "FORMAT", path: conflict?.path, message },
          // With the lines of the user, the name can still be there.
          { code: "GONE", path: conflict?.path, message: "Mine is gone." },
        ],
      }),
      tool: "update",
      now: 0,
    });
    expect(text).toContain(`\n\n${conflict?.path}\n${message}\nLine 12\n`);
    expect(text).not.toContain("Mine is gone.");
  });

  test("an answer has all lines of a file or none", () => {
    const getConflict = (name: string, count: number): Conflict => ({
      path: `src/components/ui/${name}.tsx`,
      kind: "lines",
      parts: [{ line: 1, mine: `${name}\n`.repeat(count), new: "two\n" }],
    });
    const conflicts = [
      getConflict("button", 1500),
      getConflict("long", 5000),
      getConflict("dialog", 1500),
      getConflict("input", 10),
    ];
    // The notes of other files do not take the place of the lines.
    const message = "The import in src/app.tsx is different.";
    const notes = Array.from({ length: 900 }, () => {
      return { code: "MOVED" as const, path: "src/app.tsx", message };
    });
    const getText = (conflicts: Conflict[], shown: string[]) =>
      getErrorText({
        result: getResult({ conflicts, notes }),
        tool: "update",
        now: 0,
        // The long file was shorter in the call before.
        choices: { mine: ["src/components/ui/ui.css"], new: ["long.tsx"] },
        onShow: ({ path }) => shown.push(path),
        notice: TEST_NOTICE,
      });
    const shown: string[] = [];
    const text = getText(conflicts, shown);
    expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
    // A small file after a long one still fits.
    expect(shown).toEqual([
      "src/components/ui/button.tsx",
      "src/components/ui/input.tsx",
    ]);
    expect(text.match(/^ {2}button$/gm)).toHaveLength(1500);
    expect(text.match(/^ {2}input$/gm)).toHaveLength(10);
    expect(text).not.toMatch(/^ {2}(long|dialog)$/m);
    expect(text).not.toContain(message);
    expect(text).toContain("Do not choose for the user");
    expect(text.endsWith(`\n\n${TEST_NOTICE}`)).toBe(true);
    const start = text.indexOf("This answer would be too long");
    expect(text.slice(start, text.indexOf("\n\nShow the lines")))
      .toMatchInlineSnapshot(`
        "This answer would be too long with the lines of the files below. Do not choose a side for them yet. When each file above has a side, the next answer has more lines:
        src/components/ui/dialog.tsx

        These files have too many lines for an answer, so this tool takes only "mine" for them, which keeps the lines of the user. When the user wants the new lines, they look at their own lines in these files first, and then run this in the terminal: npx ariakit@latest update --cwd /projects/shop --mine src/components/ui/ui.css --new src/components/ui/long.tsx
        src/components/ui/long.tsx"
      `);

    // The user sees the only file in the terminal.
    const onlyShown: string[] = [];
    const only = getText(conflicts.slice(1, 2), onlyShown);
    expect(onlyShown).toEqual([]);
    expect(only).toMatchInlineSnapshot(`
      "2 files have lines that the user and Ariakit both changed.
      This tool changed nothing.

      These files have too many lines for an answer, so this tool takes only "mine" for them, which keeps the lines of the user. When the user wants the new lines, they look at their own lines in these files first, and then run this in the terminal: npx ariakit@latest update --cwd /projects/shop --mine src/components/ui/ui.css --new src/components/ui/long.tsx
      src/components/ui/long.tsx

      Ask the user what they want. To keep the lines of the user, this call returns the plan, and changes nothing: update({ "project": "/projects/shop", "version": "2026-12-15", "mine": ["src/components/ui/ui.css", "src/components/ui/long.tsx"] })

      This is a local version of Ariakit."
    `);

    // The text about a long file takes the place of another one.
    for (let count = 2100; count < 2300; count += 1) {
      const paths: string[] = [];
      const almost = getConflict("dialog", count);
      const text = getText([getConflict("long", 5000), almost], paths);
      expect(paths.length > 0).toBe(!text.includes("Ask the user what"));
      expect(text.includes("each file above")).toBe(false);
    }
  });

  test("a conflict with only empty lines says so", () => {
    const parts = [{ line: 3, mine: "\n", new: "" }];
    const path = "src/components/ui/edge.ts";
    const text = getErrorText({
      result: getResult({ conflicts: [{ path, kind: "removed", parts }] }),
      tool: "update",
      now: 0,
    });
    expect(text).toContain("\nLine 3: no lines, or only empty ones\n");
    const linesText = getErrorText({
      result: getResult({ conflicts: [{ path, kind: "lines", parts }] }),
      tool: "update",
      now: 0,
    });
    expect(linesText).toContain(
      "\nLine 3: only the empty lines are different\n",
    );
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
        "tabs/nextjs: This example is a folder of pages, so read it and write your own.",
    },
    { ok: false, code: "REQUEST", message: "Ask for 1 to 200 names." },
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

  const getTexts = (tool: Tool, errors: Failure[]) =>
    errors
      .map((result) => {
        const text = getErrorText({ result, tool, project, now: 0 });
        return `${result.code}\n${text}\n`;
      })
      .join("\n");

  test("each one says that nothing changed, and what to do next", () => {
    expect(getTexts("add", errors)).toMatchInlineSnapshot(`
      "CSS
      There is no file src/app.css in the project.
      This tool changed nothing.
      Call add again with another "css".

      REQUEST
      tabs/nextjs: This example is a folder of pages, so read it and write your own.
      This tool changed nothing.
      To read it, call read({ "name": "tabs/nextjs", "part": "source", "project": "/projects/shop" }). For the other names, call add again without it.

      REQUEST
      Ask for 1 to 200 names.
      This tool changed nothing.
      Follow this message. Call this tool again only with other inputs.

      REQUIREMENT
      src/index.css gives the classes of Tailwind CSS a prefix, and our files have none.
      This tool changed nothing.
      Tell the user that the Ariakit UI components work only without a prefix.

      EXISTS
      These files are in the way of ours: src/components/ui/button.tsx.
      This tool changed nothing.
      This tool never replaces a file. Move or rename these files, or keep them and leave out this name.

      NEEDS_UPDATE
      ui/button-group is new in 2026-12-15.
      This tool changed nothing.
      Ask the user if you can update the Ariakit files of the project. Only after a yes, call update({ "project": "/projects/shop" })

      CONFIG
      ariakit.json has another stylesheet.
      This tool changed nothing.
      Look at the ariakit.json of the project. After the first add, call add with only "names" and "project".

      VERSION
      The version 2020-01-01 does not exist.
      This tool changed nothing.
      The version in the ariakit.json of the project is wrong. The Git history of this file has the one from before.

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

  test("the ones of update have other steps", () => {
    const updateErrors: Failure[] = [
      {
        ok: false,
        code: "REQUEST",
        message: "There is no conflict in button.tsx.",
      },
      {
        ok: false,
        code: "EXISTS",
        message:
          "These files are in the way of ours: src/components/ui/edge.tsx.",
        data: { paths: ["src/components/ui/edge.tsx"] },
      },
      {
        ok: false,
        code: "CONFIG",
        message: "/projects/shop has no ariakit.json.",
      },
      {
        ok: false,
        code: "CONFIG",
        message:
          'ariakit.json has a Git conflict in line 3. Keep the "files" and the "pinned" of both sides. If the "version" is different too, keep the older one, and then run update.',
      },
      {
        ok: false,
        code: "VERSION",
        message: "The version 2020-01-01 does not exist.",
      },
      {
        ok: false,
        code: "CHANGED",
        message:
          "src/index.css changed in the meantime, so nothing was written.",
      },
      {
        ok: false,
        code: "WRITE",
        message: "Cannot write src/index.css (EACCES).",
      },
    ];
    expect(getTexts("update", updateErrors)).toMatchInlineSnapshot(`
      "REQUEST
      There is no conflict in button.tsx.
      This tool changed nothing.
      Call update again without "apply" and "version". Pass only the paths of files with a conflict, each one either in "mine" or in "new".

      EXISTS
      These files are in the way of ours: src/components/ui/edge.tsx.
      This tool changed nothing.
      This tool replaces only the Ariakit files. Move or rename these files, and then call update again.

      CONFIG
      /projects/shop has no ariakit.json.
      This tool changed nothing.
      Look at the ariakit.json of the project. Without that file, call add first.

      CONFIG
      ariakit.json has a Git conflict in line 3. Keep the "files" and the "pinned" of both sides. If the "version" is different too, keep the older one, and then run update.
      This tool changed nothing.
      Ask the user before you change this file. Then call this tool again.

      VERSION
      The version 2020-01-01 does not exist.
      This tool changed nothing.
      Call update again without "version". If it fails again: The version in the ariakit.json of the project is wrong. The Git history of this file has the one from before.

      CHANGED
      src/index.css changed in the meantime, so nothing was written.
      Call update again without "apply" and "version", because the plan can be a different one now.

      WRITE
      Cannot write src/index.css (EACCES).
      If files could not be put back, the message names them. Otherwise, this tool changed nothing. Ask the user to look at this. Then call this tool again.
      "
    `);
  });

  test("the notice is the end of an error too", () => {
    const [result] = errors;
    if (!result) throw new Error("There is no example");
    const text = getErrorText({
      result,
      tool: "add",
      project,
      now: 0,
      notice: TEST_NOTICE,
    });
    expect(text.endsWith(`\n\n${TEST_NOTICE}`)).toBe(true);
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
