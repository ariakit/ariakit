import { join } from "node:path";
import type { Plan } from "../src/protocol.ts";
import {
  checkDialog,
  dialogCode,
  getDialogImport,
  viteApp,
} from "./utils/dialog.ts";
import { readFile, readFolder, readJson, writeFile } from "./utils/files.ts";
import { expect, test } from "./utils/fixtures.ts";
import { allowCode, getCodePattern, signUp } from "./utils/person.ts";
import {
  createProject,
  readPackageJson,
  runScript,
  serveProject,
} from "./utils/project.ts";
import { getSignIn, getValue, runWhenAllowed } from "./utils/results.ts";
import { signIn } from "./utils/sign-in.ts";
import { readVersion, saveVersions } from "./utils/versions.ts";

test("a person without an account adds a component to a Vite project", async ({
  page,
  folder,
  machine,
}) => {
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
  expect(readJson(path, "ariakit.json")).toEqual({
    format: 1,
    version: manifest.version,
    css: "src/index.css",
    folders: {
      examples: "src/components",
      components: "src/components/ui",
      styles: "src/components/ui",
    },
    endings: "keep",
    useClient: false,
    components: expect.arrayContaining(["dialog"]),
  });
  expect(readFile(path, "src/index.css")).toMatch(
    /^@import "tailwindcss";\n@import "\.\/components\/ui\/ui\.css";\n/m,
  );

  const addedFiles = readFolder(path);
  getValue(await add());
  expect(readFolder(path)).toEqual(addedFiles);

  writeFile(path, "src/App.tsx", viteApp);
  await runScript(project, "lint");
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});

test("a server component of Next.js uses our files", async ({
  page,
  browser,
  folder,
  machine,
}) => {
  await saveVersions("second");
  const project = await createProject({
    kind: "next",
    path: join(folder, "My project"),
  });
  const { path } = project;
  await signIn({ page, machine, path });
  const names = ["ui/dialog", "ui/button", "ui/frame", "ui/badge"];
  getValue(await machine.runJson(path, "add", ...names));

  writeFile(
    path,
    "app/page.tsx",
    `import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ink } from "@/components/ui/ink";
import { Frame } from "@/components/ui/frame";
${getDialogImport("@/components/ui/dialog")}

export default async function Home() {
  return (
    <main>
      <Button $lightnessPush render={<Link href="/" />}>
        Go to the start page
      </Button>
      <Frame $border $p={4} render={<Link href="/" />}>
        <h2>Sales report</h2>
      </Frame>
      <Badge $layer="success" render={<strong />}>Paid</Badge>
      <a href="#more" {...ink.jsx({ $ink: 50 })}>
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

  // Without JavaScript, only the server can have made the page.
  await using context = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await context.newPage();
  await staticPage.goto(server.url);
  const startPage = staticPage.getByRole("link", {
    name: "Go to the start page",
  });
  await expect(startPage).toHaveAttribute("href", "/");
  await expect(startPage).toHaveClass(/ui-button/);
  await expect(startPage).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const card = staticPage.getByRole("link", { name: "Sales report" });
  await expect(card).toHaveAttribute("href", "/");
  await expect(card).toHaveCSS("padding-top", "16px");
  const badge = staticPage.locator("strong", { hasText: "Paid" });
  await expect(badge).toHaveClass(/ui-badge/);
  await expect(badge).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

  // Server code can call a style recipe that has a file of its own.
  const link = staticPage.getByRole("link", { name: "Read more" });
  await expect(link).toHaveClass(/ak-ink/);
});

test("add installs the packages that a project does not have", async ({
  page,
  folder,
  machine,
}) => {
  await saveVersions("second");
  const project = await createProject({
    kind: "vite",
    path: join(folder, "My project"),
    hasPackages: false,
  });
  const { path } = project;
  await signIn({ page, machine, path });
  const { needs } = getValue(
    await machine.runJson<Plan>(path, "add", "ui/dialog"),
  );

  const names = Object.keys(needs);
  expect(names).toEqual(
    expect.arrayContaining(["@ariakit/react", "@ariakit/tailwind", "clava"]),
  );
  const { dependencies, devDependencies } = readPackageJson(path);
  const installed = Object.keys({ ...dependencies, ...devDependencies });
  expect(installed).toEqual(expect.arrayContaining(names));

  writeFile(path, "src/App.tsx", viteApp);
  await runScript(project, "build");
});
