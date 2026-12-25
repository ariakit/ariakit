import { join } from "node:path";
import { projectConfigSchema } from "../src/protocol.ts";
import { checkDialog, viteApp } from "./utils/dialog.ts";
import { readJson, writeFile } from "./utils/files.ts";
import { expect, test, waitForAreas } from "./utils/fixtures.ts";
import { createProject, serveProject } from "./utils/project.ts";
import { getValue } from "./utils/results.ts";
import { signIn } from "./utils/sign-in.ts";
import { getFileIds, readVersion, saveVersions } from "./utils/versions.ts";

test("two processes add two components to one project", async ({
  page,
  folder,
  machine,
}) => {
  waitForAreas("CLI", "Server");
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

  const { manifest } = readVersion("second");
  const { files } = projectConfigSchema.parse(readJson(path, "ariakit.json"));
  expect(files).toEqual(getFileIds(manifest, "ui/dialog", "ui/tabs").sort());

  // The build checks the types of all files, also of the tabs.
  writeFile(path, "src/App.tsx", viteApp);
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});
