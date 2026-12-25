import { join } from "node:path";
import { run } from "../../ariakit-scripts/src/cli-version-test/run.ts";
import { BETA_NOTICE } from "../src/protocol.ts";
import { checkDialog, viteApp } from "./utils/dialog.ts";
import { readFile, readFolder, writeFile } from "./utils/files.ts";
import { expect, test } from "./utils/fixtures.ts";
import { startMcp } from "./utils/mcp.ts";
import { allowCode, getCodePattern, signUp } from "./utils/person.ts";
import {
  createProject,
  readPackageJson,
  serveProject,
} from "./utils/project.ts";
import { getSignIn, runWhenAllowed } from "./utils/results.ts";
import { saveVersions } from "./utils/versions.ts";

test("an agent adds a component for a person without an account", async ({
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
  const files = readFolder(path);

  using oldEditor = await startMcp(machine, "2025-11-25");
  const tools = await oldEditor.listTools();
  expect(tools.map(({ name }) => name).sort()).toEqual(["add", "list", "read"]);
  const refused = await oldEditor.callTool("list", {});
  expect(refused.isError).toBe(true);

  // The terminal goes on with the code of the MCP server.
  const login = () => machine.runJson(path, "login");
  const { url, userCode } = getSignIn(await login());
  expect(refused.text).toContain(url);
  expect(refused.text).toMatch(getCodePattern(userCode));
  await signUp(page, url);
  await allowCode(page, userCode, "Ariakit MCP server");
  await runWhenAllowed(login);

  const list = await oldEditor.callTool("list", {});
  expect(list.isError).toBe(false);
  expect(list.text).toContain("ui/dialog");
  expect(list.text).toContain(BETA_NOTICE);
  expect(await oldEditor.close()).toEqual({ code: 0, wrongLines: [] });
  expect(readFolder(path)).toEqual(files);

  using newEditor = await startMcp(machine, "2026-07-28");
  const input = { names: ["ui/dialog"], project: path };
  const missing = await newEditor.callTool("add", input);
  expect(missing.isError).toBe(true);
  expect(missing.text).toContain('"folders"');
  expect(missing.text).toContain('"css"');
  expect(readFolder(path)).toEqual(files);
  const added = await newEditor.callTool("add", {
    ...input,
    folders: { components: "src/components/ui" },
    css: "src/index.css",
    useClient: false,
  });
  expect(added.isError).toBe(false);
  expect(added.text).toContain(BETA_NOTICE);
  expect(await newEditor.close()).toEqual({ code: 0, wrongLines: [] });

  // It never installs. The agent installs what the project does not have.
  expect(readFile(path, "package.json")).toBe(files["package.json"]);
  const [, needs = ""] =
    /^The files need .*packages: (.+)$/m.exec(added.text) ?? [];
  const { dependencies, devDependencies } = readPackageJson(path);
  const packages = needs.split(", ").filter((item) => {
    const name = item.slice(0, item.lastIndexOf("@"));
    return !dependencies[name] && !devDependencies[name];
  });
  expect(packages).not.toEqual([]);
  await run("pnpm", ["add", ...packages], path);

  writeFile(path, "src/App.tsx", viteApp);
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});
