import { join } from "node:path";
import { checkDialog, viteApp } from "./utils/dialog.ts";
import { writeFile } from "./utils/files.ts";
import { expect, test } from "./utils/fixtures.ts";
import { createProject, getComponents, serveProject } from "./utils/project.ts";
import { getValue } from "./utils/results.ts";
import { signIn } from "./utils/sign-in.ts";
import { saveVersions } from "./utils/versions.ts";

test("two processes add two components to one project", async ({
  page,
  folder,
  machine,
}) => {
  await saveVersions("second");
  // Without the packages, both also want to change `package.json`.
  const project = await createProject({
    kind: "vite",
    path: join(folder, "My project"),
    hasPackages: false,
  });
  const { path } = project;
  await signIn({ page, machine, path });
  const results = await Promise.all([
    machine.runJson(path, "add", "ui/dialog"),
    machine.runJson(path, "add", "ui/tabs"),
  ]);
  for (const result of results) {
    getValue(result);
  }

  expect(getComponents(path)).toEqual(
    expect.arrayContaining(["dialog", "tabs"]),
  );

  // The build checks the types of all files, also of the tabs.
  writeFile(path, "src/App.tsx", viteApp);
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});
