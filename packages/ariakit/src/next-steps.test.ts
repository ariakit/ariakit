import { execFileSync } from "node:child_process";
import { basename, dirname, join } from "node:path";
import { expect, onTestFinished, test, vi } from "vitest";
import type { Failure } from "./api.ts";
import { getCommand, getNextStep } from "./next-steps.ts";
import { readProject } from "./project.ts";
import type { Code, Plan } from "./protocol.ts";
import { createFolder } from "./test-utils/project.ts";

const plan: Plan = {
  project: "/Users/ada/shop",
  items: [],
  from: "2026-12-01",
  to: "2026-12-15",
  latest: "2026-12-15",
  css: "src/index.css",
  folders: {
    examples: "src/components",
    components: "src/components/ui",
    styles: "src/components/ui",
  },
  write: [],
  remove: [],
  kept: [],
  conflicts: [
    { path: "src/components/ui/ui.css", kind: "lines", parts: [] },
    { path: "src/components/ui/button.tsx", kind: "removed", parts: [] },
  ],
  needs: {},
  packages: {
    missing: {},
    tooOld: { clava: "^0.7.5", tailwindcss: ">=4.3.3" },
  },
  install: {
    manager: "npm",
    commands: [
      'npm install "clava@^0.7.5"',
      'npm install --save-dev "tailwindcss@^4.3.3"',
    ],
  },
  notes: [],
};

/** TypeScript fails when a code has no example here. */
const failures: { [C in Code]: Extract<Failure, { code: C }>[] } = {
  SIGN_IN: [
    {
      ok: false,
      code: "SIGN_IN",
      message: "You are not signed in.",
      data: {
        userCode: "BCDFGHJK",
        url: "https://next.ariakit.com/device?user_code=BCDFGHJK",
        expiresAt: 0,
      },
    },
  ],
  UPGRADE: [
    {
      ok: false,
      code: "UPGRADE",
      message: "This version of ariakit is too old.",
      // Not the tag of this program.
      data: { command: "npx ariakit@next" },
    },
  ],
  LIMIT: [
    {
      ok: false,
      code: "LIMIT",
      message: "Your account can make 60 requests in a minute.",
    },
  ],
  REQUEST: [
    {
      ok: false,
      code: "REQUEST",
      message: "The components and the utils need two folders.",
    },
  ],
  SERVER: [
    { ok: false, code: "SERVER", message: "Something went wrong on our side." },
  ],
  NETWORK: [
    {
      ok: false,
      code: "NETWORK",
      message: "Cannot reach https://next.ariakit.com (ENOTFOUND).",
    },
  ],
  VERSION: [
    {
      ok: false,
      code: "VERSION",
      message: "The version 2020-01-01 does not exist.",
    },
  ],
  NAME: [
    {
      ok: false,
      code: "NAME",
      message: "Unknown name: dialogs",
      data: {
        unknown: ["dialogs"],
        similar: ["dialog", "ui/dialog", "a", "b", "c", "d"],
      },
    },
    {
      ok: false,
      code: "NAME",
      message: "Unknown name: xyz",
      data: { unknown: ["xyz"], similar: [] },
    },
  ],
  NEEDS_UPDATE: [
    {
      ok: false,
      code: "NEEDS_UPDATE",
      message: "Only the version 2026-12-15 or a newer one has tabs.",
      data: { names: ["tabs"], since: "2026-12-15" },
    },
  ],
  PLUS: [
    {
      ok: false,
      code: "PLUS",
      message: "dialog/wizard needs Ariakit Plus.",
      data: {
        url: "https://next.ariakit.com/plus",
        command: "npx ariakit@latest add ui/button ui/dialog",
      },
    },
  ],
  PROJECT: [
    {
      ok: false,
      code: "PROJECT",
      message:
        "There is no package.json in /Users/ada or in a folder around it.",
      data: {},
    },
    {
      ok: false,
      code: "PROJECT",
      message:
        "/Users/ada/work is the root of a monorepo, and it has no React.",
      data: { packages: ["apps/admin", "apps/shop"] },
    },
    {
      ok: false,
      code: "PROJECT",
      message: "The package.json in /Users/ada/shop is broken.",
      data: {},
    },
  ],
  REQUIREMENT: [
    {
      ok: false,
      code: "REQUIREMENT",
      message: "This project has no Tailwind CSS.",
      data: {
        missing: ["tailwindcss"],
        url: "https://tailwindcss.com/docs/installation/using-vite",
      },
    },
    {
      ok: false,
      code: "REQUIREMENT",
      message: "This project has no Tailwind CSS.",
      data: {
        missing: ["tailwindcss"],
        packages: ["apps/admin", "packages/ui"],
        url: "https://tailwindcss.com/docs/installation/framework-guides/nextjs",
      },
    },
    {
      ok: false,
      code: "REQUIREMENT",
      message: "The React of this project is too old. Our files need >=19.",
      data: { missing: ["react"] },
    },
  ],
  CONFIG: [
    {
      ok: false,
      code: "CONFIG",
      message: 'ariakit.json is broken. Line 3: "css" is missing.',
    },
    {
      ok: false,
      code: "CONFIG",
      message:
        'ariakit.json has a Git conflict in line 3. Keep the "components" and the "whole" of both sides. If the "version" is different too, keep the older one, and then run update.',
    },
    {
      ok: false,
      code: "CONFIG",
      message:
        "src/ui/button.tsx has a syntax error in line 3, so nobody can tell your code from ours. Correct it first.",
    },
    {
      ok: false,
      code: "CONFIG",
      message:
        "src/ui/list.tsx would have button twice, because our new code needs the same name there. Rename what is there now, and its uses, first.",
    },
    {
      ok: false,
      code: "CONFIG",
      message:
        "src/ui/button.tsx would lose its default export, which you added. Put that export into a file of your own first.",
    },
  ],
  CSS: [
    {
      ok: false,
      code: "CSS",
      message:
        "More than one stylesheet imports Tailwind CSS: src/index.css, src/my admin.css.",
      data: { found: ["src/index.css", "src/my admin.css"] },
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
        "The path of the stylesheet has a character that is not allowed: src/ada's.css",
      data: { found: ["src/ada's.css"] },
    },
  ],
  EXISTS: [
    {
      ok: false,
      code: "EXISTS",
      message: "src/components/ui/button.tsx is not from Ariakit.",
      data: { paths: ["src/components/ui/button.tsx"] },
    },
  ],
  PACKAGES: [
    {
      ok: false,
      code: "PACKAGES",
      message: "These packages are too old: clava, tailwindcss.",
      data: plan,
    },
    {
      ok: false,
      code: "PACKAGES",
      message: "These packages are too old: clava, tailwindcss.",
      data: { ...plan, install: null },
    },
  ],
  CONFLICT: [
    {
      ok: false,
      code: "CONFLICT",
      message: "Two files have conflicts, so nothing was written.",
      data: plan,
    },
  ],
  EDITED: [
    {
      ok: false,
      code: "EDITED",
      message:
        "ui/input needs code from button, which you changed (1 line in src/ui/button.tsx).",
      data: {
        names: ["ui/input"],
        edited: [
          {
            name: "button",
            path: "src/ui/button.tsx",
            changedLines: 1,
            fits: true,
          },
        ],
      },
    },
  ],
  CHANGED: [
    {
      ok: false,
      code: "CHANGED",
      message: "src/index.css changed in the meantime, so nothing was written.",
    },
  ],
  BUSY: [
    {
      ok: false,
      code: "BUSY",
      message: "Another program changes this project right now.",
    },
  ],
  INSTALL: [
    {
      ok: false,
      code: "INSTALL",
      message: "npm could not install the packages, so nothing was written.",
    },
  ],
  WRITE: [
    {
      ok: false,
      code: "WRITE",
      message: "Cannot read or write /Users/ada/shop/ariakit.json (EACCES).",
    },
  ],
};

test.each([
  "src/ui/a.tsx would import b from src/ui/b.ts, which would not export it.",
  "src/ui/a.tsx would import src/ui/b.ts, which would not be there any more.",
  "src/ui/a.tsx would use b, which it would not have any more.",
  "src/ui/a.ts would have the JSX of B, which works only in a file with the ending .tsx.",
])(
  "a problem with the code of the person needs no other file: %s",
  (message) => {
    const failure: Failure = { ok: false, code: "CONFIG", message };
    expect(getNextStep(failure, ["add", "dialog"])).toBe(
      "Nothing was written. Then run the command again.",
    );
  },
);

test("each error says what to do next", () => {
  const args = ["add", "dialog", "--cwd", "apps/shop"];
  const texts = Object.values(failures)
    .flat()
    .map(
      (failure) =>
        `${failure.code}: ${failure.message}\n${getNextStep(failure, args)}\n`,
    );
  expect(texts.join("\n")).toMatchInlineSnapshot(`
    "SIGN_IN: You are not signed in.
    Then run the command again.

    UPGRADE: This version of ariakit is too old.
    To use the newest version, run: npx ariakit@next add dialog --cwd apps/shop

    LIMIT: Your account can make 60 requests in a minute.
    Wait a minute, and then run the command again.

    REQUEST: The components and the utils need two folders.
    For help, run: npx ariakit@latest add --help

    SERVER: Something went wrong on our side.
    Run the command again in a minute. If it fails again, tell us: https://github.com/ariakit/ariakit/issues

    NETWORK: Cannot reach https://next.ariakit.com (ENOTFOUND).
    Check your network, and then run the command again.

    VERSION: The version 2020-01-01 does not exist.
    Check the "version" in the ariakit.json of the project.

    NAME: Unknown name: dialogs
    Similar names: dialog, ui/dialog, a, b, c
    For all names, run: npx ariakit@latest list --cwd apps/shop

    NAME: Unknown name: xyz
    For all names, run: npx ariakit@latest list --cwd apps/shop

    NEEDS_UPDATE: Only the version 2026-12-15 or a newer one has tabs.
    To update the project, run: npx ariakit@latest update --cwd apps/shop
    Then run the command again.

    PLUS: dialog/wizard needs Ariakit Plus.
    Ariakit Plus: https://next.ariakit.com/plus
    Without Plus, this works: npx ariakit@latest add ui/button ui/dialog --cwd apps/shop

    PROJECT: There is no package.json in /Users/ada or in a folder around it.
    Run the command in the folder of your app, or name that folder with --cwd.

    PROJECT: /Users/ada/work is the root of a monorepo, and it has no React.
    Run the command in the folder of your app, or name that folder with --cwd.
    These packages of the monorepo have React:
      --cwd apps/admin
      --cwd apps/shop

    PROJECT: The package.json in /Users/ada/shop is broken.
    Fix that file, and then run the command again.

    REQUIREMENT: This project has no Tailwind CSS.
    This guide of Tailwind CSS helps: https://tailwindcss.com/docs/installation/using-vite
    What a project needs: https://next.ariakit.com/install/#requirements

    REQUIREMENT: This project has no Tailwind CSS.
    These packages of the monorepo have Tailwind CSS. If your components are in one of them, run the command there:
      --cwd apps/admin
      --cwd packages/ui
    If not, this guide of Tailwind CSS helps: https://tailwindcss.com/docs/installation/framework-guides/nextjs
    What a project needs: https://next.ariakit.com/install/#requirements

    REQUIREMENT: The React of this project is too old. Our files need >=19.
    What a project needs: https://next.ariakit.com/install/#requirements

    CONFIG: ariakit.json is broken. Line 3: "css" is missing.
    The first add writes ariakit.json, with the version and the folders of the project. Without that file, choose paths in the project: --css <file> for the stylesheet, and --folder components=<path> and --folder examples=<path> for the folders. Otherwise, check it, and then run the command again.

    CONFIG: ariakit.json has a Git conflict in line 3. Keep the "components" and the "whole" of both sides. If the "version" is different too, keep the older one, and then run update.
    To update the project, run: npx ariakit@latest update --cwd apps/shop

    CONFIG: src/ui/button.tsx has a syntax error in line 3, so nobody can tell your code from ours. Correct it first.
    Nothing was written. Then run the command again.

    CONFIG: src/ui/list.tsx would have button twice, because our new code needs the same name there. Rename what is there now, and its uses, first.
    Nothing was written. Then run the command again.

    CONFIG: src/ui/button.tsx would lose its default export, which you added. Put that export into a file of your own first.
    Nothing was written. Then run the command again.

    CSS: More than one stylesheet imports Tailwind CSS: src/index.css, src/my admin.css.
    Run the command again with the stylesheet that your app loads:
      --css src/index.css
      --css 'src/my admin.css'

    CSS: No stylesheet imports Tailwind CSS.
    Add @import "tailwindcss"; to the stylesheet that your app loads, and then run the command again.
    If this stylesheet gets Tailwind CSS from another file, name it with --css.

    CSS: The path of the stylesheet has a character that is not allowed: src/ada's.css
    Rename that stylesheet or its folder, and then run the command again.

    EXISTS: src/components/ui/button.tsx is not from Ariakit.
    Move or rename what is there, and then run the command again.

    PACKAGES: These packages are too old: clava, tailwindcss.
    Run this in /Users/ada/shop, and then run the command again:
      npm install "clava@^0.7.5"
      npm install --save-dev "tailwindcss@^4.3.3"

    PACKAGES: These packages are too old: clava, tailwindcss.
    Update these packages, and then run the command again.

    CONFLICT: Two files have conflicts, so nothing was written.
    Run the command again with --mine to keep your lines in all of these files, or with --new to take ours. For one file only, name it:
      --mine src/components/ui/ui.css
      --mine src/components/ui/button.tsx
    The new version does not have these files, so --new deletes them: src/components/ui/button.tsx

    EDITED: ui/input needs code from button, which you changed (1 line in src/ui/button.tsx).
    Nothing was written. Run the command again with one of these:
      --edited keep   the project has the shared code twice
      --edited split  the shared code moves out, and your lines stay

    CHANGED: src/index.css changed in the meantime, so nothing was written.
    Run the command again.

    BUSY: Another program changes this project right now.
    Wait until it is done, and then run the command again.

    INSTALL: npm could not install the packages, so nothing was written.
    Look at the output of the package manager, and then run the command again.
    With --no-install, the command only writes the files and shows what to install.

    WRITE: Cannot read or write /Users/ada/shop/ariakit.json (EACCES).
    Check the permissions and the free space of the disk, and then run the command again.
    If files could not be put back, restore them first. Use the copies that the message names. For a file without a copy, use Git.
    "
  `);
});

test("list has groups, and the other commands have names", () => {
  const [failure] = failures.NAME;
  if (!failure) throw new Error("There is no example");
  expect(getNextStep(failure, ["list", "dialogs", "--cwd=../shop"])).toBe(
    `Similar groups: dialog, ui/dialog, a, b, c
For all names, run: npx ariakit@latest list --cwd ../shop`,
  );
});

test("only add can choose the paths of a project without ariakit.json", () => {
  const [failure] = failures.CONFIG;
  if (!failure) throw new Error("There is no example");
  expect(getNextStep(failure, ["update"])).toBe(
    "The first add writes ariakit.json, with the version and the folders of the project. Without that file, run add first. Otherwise, check it, and then run the command again.",
  );
});

test("paths of the person that differ from ariakit.json can stay away", () => {
  const failure: Failure = {
    ok: false,
    code: "CONFIG",
    message: "ariakit.json already has src/index.css as the stylesheet.",
  };
  // Not that the file can be broken.
  expect(getNextStep(failure, ["add", "tabs", "--css=src/a.css"])).toBe(
    "To use what is in that file, leave out --css, --folder, --import, --use-client, and --no-use-client.",
  );
});

test("a path of a monorepo works from the folder of the person", () => {
  using repository = createFolder();
  repository.write("package.json", `{ "workspaces": ["apps/*"] }`);
  repository.write("docs/readme.md", "");
  repository.write(
    "apps/my shop/package.json",
    `{ "dependencies": { "react": "19" } }`,
  );
  const failure = readProject(repository.path);
  if (failure.ok) throw new Error("The root has no React");
  const quote = process.platform === "win32" ? '"' : "'";
  const getPath = (...args: string[]) =>
    getNextStep(failure, ["add", "tabs", ...args])
      .split(quote)
      .at(-2);
  const cwd = vi.spyOn(process, "cwd");
  onTestFinished(() => {
    cwd.mockRestore();
  });
  // The program finds the root of the monorepo from each folder in it.
  cwd.mockReturnValue(join(repository.path, "docs"));
  expect(getPath()).toBe(join("..", "apps", "my shop"));
  expect(getPath("--cwd", "..")).toBe(join("..", "apps", "my shop"));
  cwd.mockReturnValue(dirname(repository.path));
  const name = basename(repository.path);
  expect(getPath("--cwd", name)).toBe(join(name, "apps", "my shop"));
});

test("the command without Plus needs the other options of the person", () => {
  const [failure] = failures.PLUS;
  if (!failure) throw new Error("There is no example");
  const text = "Add your other options to it.";
  for (const option of [
    "--css=src/a.css",
    "--folder=styles=a",
    "--import=utils=@/a",
    "--use-client",
    "--no-use-client",
    "--dry-run",
  ]) {
    expect(getNextStep(failure, ["add", "tabs", option])).toContain(text);
  }
  expect(getNextStep(failure, ["add", "tabs", "--cwd=a"])).not.toContain(text);
});

test("only a command that changes a project speaks of files to put back", () => {
  const [failure] = failures.WRITE;
  if (!failure) throw new Error("There is no example");
  expect(getNextStep(failure, ["login"])).toBe(
    "Check the permissions and the free space of the disk, and then run the command again.",
  );
});

test("an option without its value changes nothing", () => {
  const [failure] = failures.NEEDS_UPDATE;
  if (!failure) throw new Error("There is no example");
  expect(getNextStep(failure, ["add", "tabs", "--cwd"])).toBe(
    getNextStep(failure, ["add", "tabs"]),
  );
});

test.runIf(process.platform !== "win32")(
  "a shell reads the same arguments from a command",
  () => {
    const args = [
      "add",
      "ui/dialog",
      "--folder",
      "examples=app/routes/$lang/it's here",
      "--css=src/a b.css",
      "~/shop",
      "*",
      "",
    ];
    const command = getCommand(...args).replace(
      /^npx ariakit@latest /,
      "printf '%s\\n' ",
    );
    const output = execFileSync("sh", ["-c", command], { encoding: "utf8" });
    expect(output).toBe(`${args.join("\n")}\n`);
  },
);

test("a command has the quotes of Windows there", () => {
  vi.stubGlobal("process", { ...process, platform: "win32" });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  expect(getCommand("add", "--cwd", "C:\\my shop\\")).toBe(
    'npx ariakit@latest add --cwd "C:\\my shop\\\\"',
  );
});
