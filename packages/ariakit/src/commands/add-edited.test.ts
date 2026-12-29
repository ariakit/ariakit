import { describe, expect, test, vi } from "vitest";
import { runProgram } from "../test-utils/program.ts";
import { createProject, readAll } from "../test-utils/project.ts";
import type { TestFolder } from "../test-utils/project.ts";
import { startSignedInServer } from "../test-utils/sign-in.ts";
import { startInTerminal } from "../test-utils/terminal.ts";

const button = "src/components/ui/button.tsx";

function add({ path }: TestFolder, ...args: string[]) {
  return runProgram(["add", ...args, "--no-install"], { cwd: path });
}

/** A project with one line of its own in the button. */
async function createEditedProject() {
  const project = createProject("vite");
  expect(await add(project, "ui/button")).toMatchObject({ exitCode: 0 });
  const text = project.read(button);
  project.write(button, text.replace('"font-medium"', '"font-bold"'));
  return project;
}

test("without an answer, says how to run add again", async () => {
  await using _context = await startSignedInServer();
  using project = await createEditedProject();
  const before = readAll(project);
  const { exitCode, stdout, stderr } = await add(project, "ui/input");
  expect({ exitCode, stdout }).toEqual({ exitCode: 2, stdout: "" });
  expect(stderr).toMatchInlineSnapshot(`
    "error: ui/input needs code from button, which you changed (1 line in src/components/ui/button.tsx).
    Nothing was written. Run the command again with one of these:
      --edited keep   the project has the shared code twice
      --edited split  the shared code moves out, and your lines stay
    "
  `);
  expect(readAll(project)).toEqual(before);
});

test.each([
  ["keep", '"ui-control"'],
  ["split", "extend: [control]"],
])("--edited %s answers before the question", async (answer, code) => {
  await using _context = await startSignedInServer();
  using project = await createEditedProject();
  const result = await add(project, "ui/input", "--edited", answer);
  expect(result).toMatchObject({ exitCode: 0, stderr: "" });
  expect(result.stdout).toContain(`You changed button in ${button}`);
  expect(result.stdout).toContain(
    `\nChanged   ${button} (with your changes)\n`,
  );
  expect(project.read(button)).toContain(code);
  expect(project.read(button)).toContain('"font-bold"');
});

test("--edited has no other answer", async () => {
  using project = createProject("vite");
  expect(await add(project, "ui/input", "--edited", "ask")).toMatchObject({
    exitCode: 1,
    stderr: expect.stringContaining("Allowed choices are keep, split."),
  });
});

test("docs shows the code for this project", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const read = async () => {
    const options = { cwd: project.path };
    const { stdout } = await runProgram(["docs", "ui/input"], options);
    return stdout;
  };
  expect(await read()).toContain('"ui-control",');
  await add(project, "ui/button");
  const text = await read();
  expect(text).not.toContain('"ui-control",');
  await add(project, "ui/input");
  expect(text).toContain(project.read("src/components/ui/input.tsx").trim());
});

describe.runIf(process.platform === "linux")("the question", () => {
  const start = async ({ path }: TestFolder) => {
    const args = ["add", "ui/input", "--no-install", "--cwd", path];
    const terminal = await startInTerminal(args);
    await vi.waitFor(
      () => expect(terminal.getOutput()).toContain("Cancel, and write nothing"),
      { timeout: 10_000 },
    );
    return terminal;
  };

  test.each([
    [0, '"ui-control"'],
    [1, "extend: [control]"],
  ])("takes the answer %i", async (index, code) => {
    await using _context = await startSignedInServer();
    using project = await createEditedProject();
    await using terminal = await start(project);
    expect(terminal.getOutput()).toContain(
      "ui/input needs code from button, which you changed",
    );
    terminal.choose(index);
    expect(await terminal.exitCode).toBe(0);
    expect(project.read(button)).toContain(code);
    expect(project.read(button)).toContain('"font-bold"');
  });

  test("can also stop, and then nothing changes", async () => {
    await using _context = await startSignedInServer();
    using project = await createEditedProject();
    const before = readAll(project);
    await using terminal = await start(project);
    terminal.choose(2);
    expect(await terminal.exitCode).toBe(130);
    expect(readAll(project)).toEqual(before);
  });
});
