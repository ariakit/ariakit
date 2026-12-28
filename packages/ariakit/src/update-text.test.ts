import { expect, test } from "vitest";
import type { Conflict, Plan } from "./protocol.ts";
import {
  getConflictsText,
  getPlanText,
  getUpdateText,
  hasChanges,
} from "./update-text.ts";

const emptyPlan: Plan = {
  project: "/project",
  items: [],
  from: "1",
  to: "2",
  latest: "2",
  css: "src/index.css",
  folders: {
    examples: "src",
    components: "src/ui",
    styles: "src/ui",
    utils: "src/ui/utils",
  },
  write: [],
  remove: [],
  kept: [],
  conflicts: [],
  needs: {},
  packages: { missing: {}, tooOld: {} },
  install: null,
  notes: [],
};

function getDoneText(plan: Plan, isInstalled: boolean) {
  const outcome = { isDryRun: false, canInstall: isInstalled, isInstalled };
  return getUpdateText({ plan, ...outcome });
}

function getDryRunText(plan: Plan) {
  const outcome = { isDryRun: true, canInstall: true, isInstalled: false };
  return getUpdateText({ plan, ...outcome });
}

test("the plan is short", () => {
  const plan: Plan = {
    ...emptyPlan,
    write: [
      { path: "src/ui/a.ts", text: "a", before: "" },
      { path: "src/ui/b.ts", text: "b", before: "a" },
      { path: "src/ui/c.ts", text: "c", before: null },
    ],
    remove: [{ path: "src/ui/d.ts", before: "d" }],
    kept: ["src/ui/a.ts", "src/ui/b.ts"],
    install: {
      manager: "npm",
      commands: ['npm install "a@^1.0.0"', 'npm install --save-dev "b@^1.0.0"'],
    },
    notes: [
      { code: "MOVED", path: "src/app.ts", message: "c is in a new file now." },
    ],
  };
  expect(getPlanText(plan)).toBe(`Version 2 (from 1) changes 4 files.
Edits     yours stay in src/ui/a.ts, src/ui/b.ts
New       src/ui/c.ts
Deleted   src/ui/d.ts
Packages  npm install "a@^1.0.0"
          npm install --save-dev "b@^1.0.0"`);
  expect(getDoneText(plan, true)).toBe(`Updated 4 files to version 2.
Installed the packages.
c is in a new file now.
Now run the type check of this project.`);
  expect(getDoneText(plan, false)).toBe(`Updated 4 files to version 2.
Now install the packages:
npm install "a@^1.0.0"
npm install --save-dev "b@^1.0.0"
c is in a new file now.
Now run the type check of this project.`);
});

test("says that a project is new already, or that one file was not", () => {
  // Nothing happens to an edit when nothing changes.
  const plan = { ...emptyPlan, from: "2", kept: ["src/ui/b.ts"] };
  expect(hasChanges(plan)).toBe(false);
  expect(getPlanText(plan)).toBe(
    "This project has the newest version already, 2.",
  );
  // Without a change, no answer talks about the type check.
  for (const text of [getDoneText(plan, true), getDryRunText(plan)]) {
    expect(text).toBe(getPlanText(plan));
  }
  const message = "It stays, because src/app.ts seems to import it.";
  const notes: Plan["notes"] = [{ code: "GONE", path: "src/ui/a.ts", message }];
  expect(getDoneText({ ...plan, notes }, true)).toBe(
    `${getPlanText(plan)}\n\n${message}`,
  );
  const install = { manager: "npm" as const, commands: ["npm install a"] };
  const installPlan = { ...plan, install };
  expect(hasChanges(installPlan)).toBe(true);
  expect(getPlanText(installPlan))
    .toBe(`This project has the newest version already, 2.
Packages  npm install a`);
  expect(getDoneText(installPlan, true)).toBe(`Installed the packages.
Now run the type check of this project.`);
  expect(getDryRunText({ ...installPlan, notes }))
    .toBe(`This project has the newest version already, 2.
Packages  npm install a

${message}

Nothing was written.`);
  const write = [{ path: "src/ui/a.ts", text: "a", before: "" }];
  expect(getPlanText({ ...plan, kept: [], write })).toBe(
    "Version 2 changes 1 file.",
  );
  const remove = Array.from({ length: 7 }, (_, index) => ({
    path: `${index}.ts`,
    before: "",
  }));
  expect(getPlanText({ ...plan, kept: [], remove }))
    .toBe(`Version 2 changes 7 files.
Deleted   0.ts, 1.ts, 2.ts, 3.ts, 4.ts, and 2 more`);
  const five = { ...plan, kept: [], remove: remove.slice(0, 5) };
  expect(getPlanText(five)).toBe(`Version 2 changes 5 files.
Deleted   0.ts, 1.ts, 2.ts, 3.ts, 4.ts`);
  expect(getDoneText(five, true)).toBe(`Updated 5 files to version 2.
Now run the type check of this project.`);
});

test("warns about the imports of a file with a chosen side", () => {
  const write = [{ path: "src/ui/a.ts", text: "a", before: "" }];
  const remove = [{ path: "src/ui/c.ts", before: "c" }];
  const conflicts = ["a", "b", "c"].map((name): Conflict => ({
    path: `src/ui/${name}.ts`,
    kind: name === "c" ? "removed" : "lines",
    side: "new",
    parts: [],
  }));
  const plan = { ...emptyPlan, write, remove, conflicts };
  expect(getDoneText(plan, true)).toBe(`Updated 2 files to version 2.
Now run the type check of this project.
Imports can be missing or double in src/ui/a.ts, src/ui/b.ts.`);
  const message = "No file seems to import src/ui/b.ts now.";
  const notes = [{ code: "UNUSED" as const, path: "src/ui/b.ts", message }];
  expect(getDoneText({ ...plan, notes }, true))
    .toBe(`Updated 2 files to version 2.
No file seems to import src/ui/b.ts now.
Now run the type check of this project.
Imports can be missing or double in src/ui/a.ts.`);
  // Without a new text, no side was in use.
  const install = { manager: "npm" as const, commands: ["npm install a"] };
  for (const text of [
    getDoneText({ ...emptyPlan, conflicts, install }, true),
    getDryRunText(plan),
  ]) {
    expect(text).not.toContain("Imports");
  }
});

test("shows the difference as git does", () => {
  const lines = Array.from({ length: 30 }, (_, index) => `line ${index + 1}`);
  const before = `${lines.join("\n")}\n`;
  const text = before
    .replace("line 2\n", "")
    .replace("line 7\n", "line 7\nnew\n")
    .replace("line 20\n", "changed\n");
  const write = [
    { path: "c.ts", text: "one\ntwo\n", before: null },
    { path: "b.ts", text: "a\r\n", before: "a\n" },
    { path: "a.ts", text: text.replaceAll("\n", "\r\n"), before },
  ];
  const remove = [{ path: "d.ts", before: "one\n" }];
  const plan = { ...emptyPlan, write, remove };
  expect(getDryRunText(plan)).toBe(`--- a/a.ts
+++ b/a.ts
@@ -1,10 +1,10 @@
 line 1
-line 2
 line 3
 line 4
 line 5
 line 6
 line 7
+new
 line 8
 line 9
 line 10
@@ -17,7 +17,7 @@
 line 17
 line 18
 line 19
-line 20
+changed
 line 21
 line 22
 line 23

--- a/b.ts
+++ b/b.ts
Only the line breaks are different.

--- /dev/null
+++ b/c.ts
@@ -0,0 +1,2 @@
+one
+two

--- a/d.ts
+++ /dev/null
@@ -1,1 +0,0 @@
-one

${getPlanText(plan)}

Nothing was written.`);
});

test("shows both sides of a conflict", () => {
  const path = "src/ui/ui.css";
  const plan: Plan = {
    ...emptyPlan,
    notes: [
      { code: "EARLIER", path, message: "It is old." },
      { code: "EARLIER", path: "src/ui/a.ts", message: "This is also old." },
    ],
    conflicts: [
      {
        path,
        kind: "lines",
        parts: [
          {
            line: 6,
            mine: "  --color-brand: #ff0066;",
            new: "  --color-brand: oklch(56.7% 0.15 248);",
          },
        ],
      },
    ],
  };
  expect(getConflictsText(plan, false))
    .toBe(`Some of your edits do not fit version 2, so nothing was written. Choose a side for the lines below. All other changes of both sides stay.

src/ui/ui.css
  It is old.
  line 6
  yours    --color-brand: #ff0066;
  new      --color-brand: oklch(56.7% 0.15 248);
`);
  // The next step names only the files without a choice.
  expect(getConflictsText(plan, true)).toBe(
    `${getConflictsText(plan, false)}
Keep each --mine and --new that the command has already, and add the choices below.
`,
  );
});

test("shows a long conflict, a removed file, and another format", () => {
  const lines = Array.from({ length: 22 }, (_, index) => `line ${index + 1}`);
  const message = "Only the format of src/$id/a.ts differs.";
  const plan: Plan = {
    ...emptyPlan,
    conflicts: [
      {
        path: "src/ui/a.ts",
        kind: "lines",
        parts: [
          { line: 1, mine: lines.join("\n"), new: "" },
          { line: 40, mine: "", new: "" },
          { line: 50, mine: "", new: "\n" },
        ],
      },
      {
        path: "src/ui/b.ts",
        kind: "removed",
        to: ["utils/c.ts", "utils/d.ts"],
        parts: [{ line: 3, mine: "one\n\ntwo", new: "" }],
      },
      {
        path: "src/$id/a.ts",
        kind: "lines",
        parts: [{ line: 1, mine: "a", new: "a;" }],
      },
    ],
    notes: [{ code: "FORMAT", path: "src/$id/a.ts", message }],
  };
  expect(getConflictsText(plan, false)).toContain(`

src/ui/a.ts
  line 1
  yours  ${lines.slice(0, 20).join("\n         ")}
         (2 more lines)
  new    (nothing)
  line 40: only the empty lines are different
  line 50: only the empty lines are different

src/ui/b.ts: the new version does not have this file. Its names are in src/ui/utils/c.ts, src/ui/utils/d.ts now.
  line 3
  yours  one

         two

src/$id/a.ts
  Only the format of src/$id/a.ts differs.
`);
});
