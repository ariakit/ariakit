import { join } from "node:path";
import type { Plan } from "../src/protocol.ts";
import { projectConfigSchema } from "../src/protocol.ts";
import {
  checkDialog,
  dialogCode,
  getDialogImport,
  viteApp,
} from "./utils/dialog.ts";
import { readFile, readFolder, readJson, writeFile } from "./utils/files.ts";
import { expect, test, waitForAreas } from "./utils/fixtures.ts";
import { allowCode, getCodePattern, signUp } from "./utils/person.ts";
import {
  createProject,
  readPackageJson,
  runScript,
  serveProject,
} from "./utils/project.ts";
import { getSignIn, getValue, runWhenAllowed } from "./utils/results.ts";
import { signIn } from "./utils/sign-in.ts";
import { getFileIds, readVersion, saveVersions } from "./utils/versions.ts";

test("a person without an account adds a component to a Vite project", async ({
  page,
  folder,
  machine,
}) => {
  waitForAreas("CLI", "Server");
  await saveVersions("second");
  const project = await createProject({
    kind: "vite",
    path: join(folder, "My project"),
  });
  const { path } = project;
  const files = readFolder(path);
  const add = () => machine.runJson<Plan>(path, "add", "ui/dialog");

  // The first run prints the link, and the next one goes on with it.
  const { exitCode, stdout, stderr } = await machine.run(
    path,
    "add",
    "ui/dialog",
  );
  expect(exitCode).toBe(2);
  const { url, userCode } = getSignIn(await add());
  expect(stdout + stderr).toContain(url);
  expect(stdout + stderr).toMatch(getCodePattern(userCode));
  expect(readFolder(path)).toEqual(files);

  await signUp(page, url);
  await allowCode(page, userCode);
  await runWhenAllowed(add);

  const { manifest } = readVersion("second");
  const config = projectConfigSchema.parse(readJson(path, "ariakit.json"));
  expect(config).toEqual({
    format: 1,
    version: manifest.version,
    css: "src/index.css",
    earlier: [],
    folders: {
      examples: "src/components",
      components: "src/components/ui",
      styles: "src/components/ui",
      utils: "src/components/ui/utils",
    },
    endings: "keep",
    client: false,
    files: getFileIds(manifest, "ui/dialog").sort(),
  });
  expect(readFile(path, "src/index.css")).toMatch(
    /^@import "tailwindcss";\n@import "\.\/components\/ui\/index\.css";$/m,
  );

  const addedFiles = readFolder(path);
  getValue(await add());
  expect(readFolder(path)).toEqual(addedFiles);

  writeFile(path, "src/App.tsx", viteApp);
  await runScript(project, "lint");
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});

test("a server component of Next.js calls a style recipe", async ({
  page,
  browser,
  folder,
  machine,
}) => {
  waitForAreas("CLI", "Server");
  await saveVersions("second");
  const project = await createProject({
    kind: "next",
    path: join(folder, "My project"),
  });
  const { path } = project;
  await signIn({ page, machine, path });
  getValue(await machine.runJson(path, "add", "ui/dialog", "ui/button"));

  writeFile(
    path,
    "app/page.tsx",
    `import { button } from "@/components/ui/button.styles";
${getDialogImport("@/components/ui/dialog")}

export default async function Home() {
  return (
    <main>
      <a href="#more" {...button.jsx({ $kind: "bevel" })}>
        Read more
      </a>
      ${dialogCode}
    </main>
  );
}
`,
  );
  using server = await serveProject(project);
  await checkDialog(page, server.url);

  // Without JavaScript, only the server can have made the styles.
  await using context = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await context.newPage();
  await staticPage.goto(server.url);
  const link = staticPage.getByRole("link", { name: "Read more" });
  await expect(link).toHaveClass(/ui-bevel-button/);
  await expect(link).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("add installs the packages that a project does not have", async ({
  page,
  folder,
  machine,
}) => {
  waitForAreas("CLI", "Server");
  await saveVersions("second");
  const project = await createProject({
    kind: "vite",
    path: join(folder, "My project"),
    hasPackages: false,
  });
  const { path } = project;
  await signIn({ page, machine, path });
  getValue(await machine.runJson(path, "add", "ui/dialog"));

  const { manifest } = readVersion("second");
  const ids = getFileIds(manifest, "ui/dialog");
  const infos = ids.flatMap((id) => manifest.files[id] ?? []);
  const names = infos.flatMap(({ packages = [] }) => packages);
  const devNames = infos.flatMap(({ devPackages = [] }) => devPackages);
  expect(names).toContain("@ariakit/react");
  const { dependencies, devDependencies } = readPackageJson(path);
  expect(Object.keys(dependencies)).toEqual(expect.arrayContaining(names));
  expect(Object.keys(devDependencies)).toEqual(
    expect.arrayContaining(devNames),
  );

  writeFile(path, "src/App.tsx", viteApp);
  await runScript(project, "build");
});
