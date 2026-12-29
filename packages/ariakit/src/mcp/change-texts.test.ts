import { describe, expect, test } from "vitest";
import type { Failure } from "../api.ts";
import type { Conflict, Plan } from "../protocol.ts";
import { TEST_NOTICE } from "../test-utils/fixtures.ts";
import type { GetUpdateTextParams } from "./change-texts.ts";
import {
  getAddText,
  getMergeParts,
  getMergeText,
  getUpdateText,
} from "./change-texts.ts";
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

      Before you build or change a whole screen, read the design rules once: guide({ "topic": "design" })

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

      Before you build or change a whole screen, read the design rules once: guide({ "topic": "design" })"
    `);
  });

  test("nothing to add", () => {
    const plan = getTestPlan({ write: [] });
    expect(getAddText(plan)).toMatchInlineSnapshot(
      `
      "Nothing to add. /projects/shop has ui/button already (Ariakit 2026-12-15).

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      Before you build or change a whole screen, read the design rules once: guide({ "topic": "design" })"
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

      Before you build or change a whole screen, read the design rules once: guide({ "topic": "design" })"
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
    getUpdateText({ plan, isApplied: false, ...options });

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
    const getLongText = (isApplied: boolean) => {
      const longPlan = { ...plan, write };
      const text = getText({ plan: longPlan, isApplied });
      expectFullAnswer(text);
      // What the user can lose is there, and the notes too. Git has the rest.
      expect(text).toContain(
        `Deleted files:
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
      "\n\nThere are more changes than one answer can have. The user can see all of them in the terminal: npx ariakit@latest update --cwd /projects/shop --dry-run\n\n",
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
      side: "mine",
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
      side: "mine",
      to: ["utils/border.ts"],
      parts: [
        { line: 5, mine: `  class: "grid border border-current/20",`, new: "" },
        { line: 9, mine: "", new: "" },
      ],
    },
  ];

  const getText = (changes: Partial<Plan>, isApplied = true) => {
    const plan = getTestPlan({ from: "2026-12-01", conflicts, ...changes });
    return getUpdateText({ plan, isApplied, notice: TEST_NOTICE });
  };

  test("a plan names the files", () => {
    expect(getText({}, false)).toMatchInlineSnapshot(`
      "The plan for /projects/shop (Ariakit 2026-12-01 to 2026-12-15). Nothing changed yet.

      The user and Ariakit changed the same lines in these files. They keep the lines of the user, and after the update you bring in the new ones:
      src/components/ui/ui.css (2 places)
      src/components/ui/edge.ts (the new version does not have this file)

      New files:
      src/components/ui/button.tsx
      src/components/ui/index.css
      ariakit.json

      Changed files:
      src/index.css

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      Show this plan to the user. To write it: update({ "project": "/projects/shop", "version": "2026-12-15", "apply": true })

      This is a local version of Ariakit."
    `);
  });

  test("a written update has both sides of each place", () => {
    expect(getText({})).toMatchInlineSnapshot(`
      "Updated /projects/shop (Ariakit 2026-12-01 to 2026-12-15).

      The user and Ariakit changed the same lines in the files below. They have the lines of the user ("mine"), so no edit is lost, but the lines of the new version ("new") are missing:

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
      The new version does not have this file, and its code is in src/components/ui/utils/border.ts now. It stays, because it has other lines than ours. Make the edits of the user in the new place, change the imports of this file, and delete it when nothing uses it any more. The lines of the user:
      Line 5
          class: "grid border border-current/20",
      Line 9: no lines, or only empty ones

      New files:
      src/components/ui/button.tsx
      src/components/ui/index.css
      ariakit.json

      Changed files:
      src/index.css

      The files need these npm packages: react@>=19, tailwindcss@>=4.3.3, @ariakit/react@^0.4.45, clava@^0.7.5

      This tool changed only the Ariakit files. Other files can still use a name or a prop that is different now.

      Now change these places yourself, so that the code has both: what the user changed, and what the new version changed, such as another name. Where only one can stay, such as two values for the same thing, keep the one of the user, unless the text of a file above says something else. Check the imports of these files too. Then tell the user in one line for each place what you did.

      This is a local version of Ariakit."
    `);
  });

  test("a note is next to the lines that it is about", () => {
    const path = "src/components/ui/ui.css";
    const message = `Only the format of ${path} seems to differ from our text, and this project has no formatter that we know.`;
    const text = getText({
      notes: [
        { code: "FORMAT", path, message },
        { code: "GONE", path, message: "Mine is gone." },
        { code: "UNUSED", path, message: "Nothing uses it." },
        { code: "MOVED", path: "src/a.ts", message: "Another is moved." },
      ],
    });
    // Without the step, the old lines of ours would win as an edit.
    const step =
      "So the user probably changed nothing in this file. Take the new lines, in the format of the file, and keep a line of the user only when it is a real edit.";
    expect(text).toContain(
      `\n\n${path}\n${message}\n${step}\nMine is gone.\nLine 12\n`,
    );
    expect(text.split(message)).toHaveLength(2);
    expect(text).toContain("\n\nNothing uses it.\nAnother is moved.\n\n");
  });

  test("a removed file with only another format has no new lines to take", () => {
    const path = "src/components/ui/edge.ts";
    const message = "Only the format seems to differ.";
    const text = getText({ notes: [{ code: "FORMAT", path, message }] });
    expect(text).toContain(
      `\n${path}\n${message}\nSo the user probably changed nothing in this file. Move a line below to the new place only when it is a real edit.\n`,
    );
    expect(text).not.toContain("Take the new lines");
  });

  test("an agent keeps a file while something needs its names", () => {
    const path = "src/components/ui/edge.ts";
    const message = `edge from ${path} has no new place. Use border.`;
    const text = getText({ notes: [{ code: "GONE", path, message }] });
    expect(text).toContain(`\n\n${path}\n${message}\nThe new version`);
    expect(text.split(message)).toHaveLength(2);
    expect(text).toContain("and delete it when nothing uses it any more.");
  });

  test("a file that is only gone has nothing to merge", () => {
    const gone: Conflict[] = conflicts
      .filter(({ kind }) => kind === "removed")
      .map((conflict) => ({ ...conflict, to: [] }));
    const path = "src/components/ui/edge.ts";
    const message = "Only the format seems to differ.";
    const notes = [{ code: "FORMAT" as const, path, message }];
    for (const isApplied of [true, false]) {
      const text = getText({ conflicts: gone, notes }, isApplied);
      expect(text).toContain(`\n\n${message}\n\n`);
      expect(text).toContain(
        "Files that the new version does not have, and that stay because the user changed them:\nsrc/components/ui/edge.ts\n",
      );
      expect(text).not.toContain("the same lines");
      expect(text).not.toContain("Now change these places");
    }
  });

  test("a long text has all lines in its parts", () => {
    const getConflict = (name: string, count: number): Conflict => ({
      path: `src/components/ui/${name}.tsx`,
      kind: "lines",
      side: "mine",
      parts: [{ line: 1, mine: `${name}\n`.repeat(count), new: "two\n" }],
    });
    const counts = { button: 1000, long: 5000, dialog: 1000, input: 10 };
    const longPlan = getTestPlan({
      from: "2026-12-01",
      write: manyFiles,
      conflicts: Object.entries(counts).map(([name, count]) =>
        getConflict(name, count),
      ),
    });
    const parts = getMergeParts(longPlan);
    expect(parts.length).toBeGreaterThan(2);
    const allLines = parts.join("\n").split("\n");
    for (const [name, count] of Object.entries(counts)) {
      const lines = allLines.filter((line) => line === `  ${name}`);
      expect(lines).toHaveLength(count);
    }
    // Each part says which file its first lines are from.
    for (const part of parts) {
      expect(part).toMatch(/^src\/components\/ui\/\w+\.tsx(?:, continued)?\n/);
    }
    const { project } = longPlan;
    const texts = [
      getUpdateText({ plan: longPlan, isApplied: true }),
      ...parts.map((_, index) =>
        getMergeText({ project, parts, page: index + 1 }),
      ),
    ];
    for (const text of texts) {
      expect(getByteLength(text ?? "")).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
    }
    expect(texts[0]).toContain(
      `First get the next part, because only this server has it: update({ "project": "/projects/shop", "page": 2 })`,
    );
    expect(getMergeText({ project, parts, page: parts.length + 1 })).toBe(
      undefined,
    );
  });

  test("a long line keeps its spaces where a part ends", () => {
    // The parts can only end inside this line, and often after a space.
    const line = "a ".repeat(10_000);
    const [conflict] = conflicts;
    if (!conflict) throw new Error("No conflict");
    const plan = getTestPlan({
      from: "2026-12-01",
      conflicts: [{ ...conflict, parts: [{ line: 1, mine: line, new: "b" }] }],
    });
    const { project } = plan;
    const parts = getMergeParts(plan);
    const texts = [
      getUpdateText({ plan, isApplied: true }),
      getMergeText({ project, parts, page: 2 }),
    ];
    const { length } = parts.filter((part) => part.endsWith("a "));
    expect(length).toBeGreaterThan(0);
    for (const [index, text] of texts.entries()) {
      expect(text).toContain(`${parts[index]}\n\n`);
    }
  });

  test("a conflict with only empty lines says so", () => {
    const parts = [{ line: 3, mine: "\n", new: "" }];
    const path = "src/components/ui/edge.ts";
    const removed: Conflict = {
      path,
      kind: "removed",
      side: "mine",
      to: ["utils/border.ts"],
      parts,
    };
    expect(getText({ conflicts: [removed] })).toContain(
      "\nLine 3: no lines, or only empty ones\n",
    );
    const lines: Conflict = { path, kind: "lines", side: "mine", parts };
    expect(getText({ conflicts: [lines] })).toContain(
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
        message: "The version is wrong.",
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
      The version is wrong.
      This tool changed nothing.
      Follow this message. Then call update again without "apply" and "version".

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
