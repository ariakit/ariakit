import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { expect, test } from "vitest";
import { createPackageManager } from "../test-utils/package-manager.ts";
import { runAndStop, runProgram, startProgram } from "../test-utils/program.ts";
import { createProject, readAll } from "../test-utils/project.ts";
import type { TestFolder } from "../test-utils/project.ts";
import { startSignedInServer } from "../test-utils/sign-in.ts";
import { addFakePrettier } from "../test-utils/update-project.ts";

const packages = [
  "@ariakit/react@^0.4.45",
  "@ariakit/tailwind@^0.3.0",
  "clava@^0.7.5",
];

/** What a package manager changes, also before it fails. */
const changeFiles = `
  writeFileSync("package.json", "{}");
  writeFileSync("package-lock.json", "{}");
`;

function add(folder: TestFolder, ...args: string[]) {
  return runProgram(["add", ...args], { cwd: folder.path });
}

test("installs what is missing before it writes the files", async () => {
  await using context = await startSignedInServer();
  using project = createProject("vite");
  using npm = createPackageManager(
    "npm",
    `
      log(existsSync("ariakit.json") || existsSync("src/components"));
      const names = args.slice(1).map((arg) => arg.replace(/@[^@]+$/, ""));
      const dependencies = { react: "^19.0.0", tailwindcss: "^4.3.3" };
      for (const name of names) {
        dependencies[name] = "*";
      }
      writeFileSync("package.json", JSON.stringify({ dependencies }));
      console.log("added 3 packages");
    `,
  );
  const { exitCode, stdout, stderr } = await add(project, "ui/button");
  expect({ exitCode, stdout }).toEqual({
    exitCode: 0,
    stdout: `Added ui/button to src/components/ui (5 files, version 2026-12-15)
Styles    imported in src/index.css
Packages  added: @ariakit/react, @ariakit/tailwind, clava
Docs      npx ariakit@latest docs ui/button
Website   ${context.server.url}/react/components/button/

To change the brand color, add this to src/index.css after our import:
  :root { --color-brand: #c2410c; }
`,
  });
  expect(stderr)
    .toBe(`$ npm install ${packages.map((name) => `"${name}"`).join(" ")}
added 3 packages
`);
  expect(npm.getLog()).toEqual([["install", ...packages], false]);

  // Then nothing is missing.
  const again = await add(project, "ui/button");
  expect(again).toMatchObject({ exitCode: 0, stderr: "" });
  expect(npm.getLog()).toHaveLength(2);
});

test("installs dev packages with a command of their own", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  using npm = createPackageManager("npm");
  const { exitCode, stdout } = await add(project, "code-block", "--json");
  expect(exitCode).toBe(0);
  // Nothing of the package manager is in the JSON.
  expect(JSON.parse(stdout)).toMatchObject({ ok: true });
  expect(npm.getLog()).toEqual([
    ["install", "hast-util-to-html@^9.0.7"],
    ["install", "--save-dev", "@types/hast@^3.0.5"],
  ]);
});

test("says that a formatter runs, but not while it installs", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  addFakePrettier(project, `(text) => text`);
  using _npm = createPackageManager(
    "npm",
    `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1_500);`,
  );
  const fast = await add(project, "ui/button");
  expect(fast.exitCode).toBe(0);
  expect(fast.stderr).toMatch(/^\$ npm install .+\n$/);

  addFakePrettier(
    project,
    // Only the first text takes long, so that the test does not.
    `(() => {
      let delay = 1_500;
      return async (text) => {
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay = 0;
        return text;
      };
    })()`,
  );
  const slow = await add(project, "ui/dialog", "--dry-run");
  expect(slow.stderr).toBe("Formatting the files with Prettier.\n");
});

test("writes nothing when the install fails", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const before = readAll(project);
  using _npm = createPackageManager(
    "npm",
    `${changeFiles}
    console.error("npm error code E404");
    process.exit(1);`,
  );
  const { exitCode, stdout, stderr } = await add(project, "ui/button");
  expect({ exitCode, stdout }).toEqual({ exitCode: 1, stdout: "" });
  expect(stderr).toMatch(/^\$ npm install .+\nnpm error code E404\nerror: /);
  expect(stderr).toContain(
    "error: npm could not install the packages, so nothing was written.",
  );
  expect(readAll(project)).toEqual(before);
});

test("a new file with the settings of pnpm goes away too", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  project.write("pnpm-lock.yaml", "");
  const before = readAll(project);
  // For a package of the last day, pnpm writes this and goes on.
  using _pnpm = createPackageManager(
    "pnpm",
    `writeFileSync("pnpm-workspace.yaml", "minimumReleaseAgeExclude:\\n  - clava\\n");
    process.exit(1);`,
  );
  const { exitCode, stderr } = await add(project, "ui/button");
  expect(exitCode).toBe(1);
  expect(stderr).toContain("error: pnpm could not install the packages");
  expect(readAll(project)).toEqual(before);
});

test.skipIf(process.platform === "win32")(
  "Ctrl+C stops the install, and puts all files back",
  async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const before = readAll(project);
    using npm = createPackageManager(
      "npm",
      `${changeFiles}
    console.log("ready");
    setTimeout(() => log("still runs"), 1_000);`,
    );
    const { exitCode, stdout, stderr } = await runAndStop(
      ["add", "ui/button", "--json"],
      { cwd: project.path, isReady: (output) => output.includes("ready") },
    );
    expect({ exitCode, stdout }).toEqual({ exitCode: 130, stdout: "" });
    expect(stderr).toMatch(/\nStopped, and nothing was written\.\n$/);
    expect(readAll(project)).toEqual(before);
    await wait(1_500);
    expect(npm.getLog()).toHaveLength(1);
  },
);

/** A script of a package that npm starts. */
interface InstallScript {
  /** Without it, the script has no output. */
  stdio?: "inherit";
  detached?: boolean;
  ignoresStop?: boolean;
}

test.skipIf(process.platform === "win32").each<[string, InstallScript]>([
  ["needs some time to stop", { stdio: "inherit" }],
  ["needs some time to stop, and has no output", {}],
  ["does not want to stop", { stdio: "inherit", ignoresStop: true }],
  ["does not want to stop, and has no output", { ignoresStop: true }],
  // Then it gets no signal, but its output is still open.
  ["has a group of its own", { stdio: "inherit", detached: true }],
])(
  "Ctrl+C ends an install with a program that %s",
  async (_name, options) => {
    const { stdio = "ignore", detached = false, ignoresStop = false } = options;
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const before = readAll(project);
    const code = `
      const { writeFileSync } = require("node:fs");
      const change = () => writeFileSync("package.json", "[]");
      process.on("SIGTERM", () => {
        if (${ignoresStop}) return setInterval(change, 100);
        setTimeout(() => {
          change();
          process.exit();
        }, 500);
      });
      // Longer than the test, and so that nobody must stop it.
      setTimeout(() => process.exit(), 12_000);
      process.send("ready");`;
    using _npm = createPackageManager(
      "npm",
      `const { spawn } = await import("node:child_process");
      const childArgs = ["-e", ${JSON.stringify(code)}];
      const stdio = Array(3).fill(${JSON.stringify(stdio)});
      const child = spawn(process.execPath, childArgs, {
        stdio: [...stdio, "ipc"],
        detached: ${detached},
      });
      child.on("message", (message) => console.log(message));`,
    );
    const { exitCode } = await runAndStop(["add", "ui/button"], {
      cwd: project.path,
      isReady: (output) => output.endsWith("\nready\n"),
    });
    expect(exitCode).toBe(130);
    // The program of the install would be done now.
    await wait(700);
    expect(readAll(project)).toEqual(before);
  },
  10_000,
);

test.skipIf(process.platform === "win32")(
  "stops the other scripts when one fails",
  async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const before = readAll(project);
    const code = `setTimeout(() => {
      require("node:fs").writeFileSync("package.json", "[]");
    }, 1_000);`;
    using _npm = createPackageManager(
      "npm",
      `const { spawn } = await import("node:child_process");
      const childArgs = ["-e", ${JSON.stringify(code)}];
      spawn(process.execPath, childArgs, { stdio: "ignore" });
      process.exit(1);`,
    );
    const { exitCode, stderr } = await add(project, "ui/button");
    expect(exitCode).toBe(1);
    expect(stderr).toContain("error: npm could not install the packages");
    await wait(1_500);
    expect(readAll(project)).toEqual(before);
  },
);

/** A package manager that ends and leaves a script with its output open. */
function getUnfinishedInstall(exitCode: number) {
  const code = `
    setTimeout(() => {
      require("node:fs").writeFileSync("still-runs", "");
    }, 3_000);
    // Longer than the test, and so that nobody must stop it.
    setTimeout(() => {}, 12_000);`;
  return `const { spawn } = await import("node:child_process");
    const childArgs = ["-e", ${JSON.stringify(code)}];
    spawn(process.execPath, childArgs, { stdio: "inherit" });
    const output = "x".repeat(100_000) + "last line\\n";
    process.stdout.write(output, () => process.exit(${exitCode}));`;
}

test.skipIf(process.platform === "win32")(
  "a failed install does not wait for a script that prints",
  async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const before = readAll(project);
    using _npm = createPackageManager("npm", getUnfinishedInstall(1));
    const start = performance.now();
    const { exitCode, stderr } = await add(project, "ui/button");
    expect(performance.now() - start).toBeLessThan(8_000);
    expect(exitCode).toBe(1);
    expect(stderr).toContain("last line\nerror: npm could not install");
    // The script is gone too.
    await wait(3_500);
    expect(readAll(project)).toEqual(before);
  },
  20_000,
);

test.skipIf(process.platform === "win32")(
  "an install that worked does not wait for a program that it leaves",
  async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    using _npm = createPackageManager("npm", getUnfinishedInstall(0));
    const start = performance.now();
    const { exitCode, stderr } = await add(project, "ui/button");
    expect(performance.now() - start).toBeLessThan(8_000);
    expect(exitCode).toBe(0);
    expect(stderr).toMatch(/last line\n$/);
    expect(project.read("ariakit.json")).toContain("components/button.tsx");
    // It can be a server that a package needs, so it can go on.
    await expect
      .poll(() => readAll(project), { timeout: 5_000 })
      .toHaveProperty("still-runs");
  },
  20_000,
);

test("goes on when nobody reads its output any more", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  using _npm = createPackageManager(
    "npm",
    `console.log("ready");
    await new Promise((resolve) => setTimeout(resolve, 200));
    console.log("x".repeat(1_000_000));`,
  );
  // As with `ariakit add ui/button 2>&1 | head -1`.
  using child = await startProgram(["add", "ui/button"], { cwd: project.path });
  child.stdout.destroy();
  child.stderr.once("data", () => child.stderr.destroy());
  const [exitCode] = await once(child, "close");
  expect(exitCode).toBe(0);
  expect(project.read("ariakit.json")).toContain("components/button.tsx");
  expect(readAll(project)).not.toHaveProperty([".ariakit.lock"]);
});

test("a second command says that it waits for the first one", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  using npm = createPackageManager(
    "npm",
    `console.log("ready");
    await new Promise((resolve) => setTimeout(resolve, 2_500));`,
  );
  const first = add(project, "ui/button");
  await expect.poll(() => npm.getLog(), { timeout: 5_000 }).toHaveLength(1);
  const second = await add(project, "ui/separator", "--no-install");
  expect(second).toMatchObject({
    exitCode: 0,
    stderr: "Another command changes this project. Waiting.\n",
  });
  expect(await first).toMatchObject({ exitCode: 0 });
  const { files } = JSON.parse(project.read("ariakit.json"));
  expect(files).toContain("components/button.tsx");
  expect(files).toContain("components/separator.tsx");
});
