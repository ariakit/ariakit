import { rmSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { chooseConfig } from "./choose-config.ts";
import { formatConfig } from "./config.ts";
import { planAdd } from "./plan-add.ts";
import { readProject } from "./project.ts";
import type { Name } from "./protocol.ts";
import { getDocs } from "./requests.ts";
import { placeSource } from "./source.ts";
import { getModel, getVersion } from "./test-utils/fixtures.ts";
import { createProject } from "./test-utils/project.ts";
import type { TestFolder } from "./test-utils/project.ts";
import { startSignedInServer } from "./test-utils/sign-in.ts";

function getProject({ path }: TestFolder) {
  const project = readProject(path);
  if (!project.ok) throw new Error(project.message);
  return project.value;
}

async function read(name: Name, folder?: TestFolder) {
  const answer = await getDocs({ client: "cli", name, hasSource: true });
  if (!answer.ok) throw new Error(answer.message);
  return placeSource(answer.value, folder && getProject(folder)) ?? {};
}

test.each([
  "astro",
  "next",
  "next-src",
  "react-router",
  "tanstack-start",
  "vite",
] as const)(
  "shows the files that add writes in a new %s project",
  async (name) => {
    await using _context = await startSignedInServer();
    using folder = createProject(name);
    const names = ["dialog", "code-block", "ui/input"];
    const plan = await planAdd({
      client: "cli",
      names,
      project: folder.path,
    });
    if (!plan.ok) throw new Error(plan.message);
    const added = Object.fromEntries(
      plan.value.write.map(({ path, text }) => [path, text]),
    );
    for (const name of ["dialog", "code-block"]) {
      const source = await read(name, folder);
      const paths = Object.keys(source);
      expect(paths[0]).toContain(`/${name}-example`);
      expect(added).toMatchObject(source);
    }
    // Alone, it has the style recipe that the button shares with it.
    const [path = ""] = Object.keys(await read("ui/input", folder));
    expect(added).toHaveProperty([path]);
  },
);

test("a project without a stylesheet has its folders and its framework", async () => {
  await using _context = await startSignedInServer();
  using folder = createProject("next");
  const source = await read("code-block", folder);
  expect(source["components/code-block-example/index.tsx"]).toContain(
    '"use client";',
  );
  // Here, add stops and asks for the stylesheet.
  rmSync(join(folder.path, "app/globals.css"));
  expect(await read("code-block", folder)).toEqual(source);
});

test("the source has the import path of the project", async () => {
  await using _context = await startSignedInServer();
  using folder = createProject("vite");
  const chosen = chooseConfig({
    project: getProject(folder),
    version: "2026-12-15",
    model: getModel(getVersion("2026-12-15")),
    folders: { components: "src/ui" },
    imports: { components: "@/ui" },
  });
  if (!chosen.ok) throw new Error(chosen.message);
  folder.write("ariakit.json", formatConfig(chosen.value.config));
  const source = await read("dialog", folder);
  expect(source["src/components/dialog-example.tsx"]).toContain(
    'from "@/ui/button";',
  );
});

test("without a project, the source has the imports of most projects", async () => {
  await using _context = await startSignedInServer();
  const source = await read("dialog");
  expect(source["src/components/dialog-example.tsx"]).toContain(
    'from "./ui/button";',
  );
});
