import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { BETA_NOTICE } from "../src/protocol.ts";
import { checkDialog, viteApp } from "./utils/dialog.ts";
import { readFile, readFolder, writeFile } from "./utils/files.ts";
import { expect, test, waitForAreas } from "./utils/fixtures.ts";
import { startMcp } from "./utils/mcp.ts";
import { allowCode, getCodePattern, signUp } from "./utils/person.ts";
import { createProject, serveProject } from "./utils/project.ts";
import { getSignIn, runWhenAllowed } from "./utils/results.ts";
import { saveVersions } from "./utils/versions.ts";

test("an agent adds a component for a person without an account", async ({
  page,
  folder,
  machine,
}) => {
  waitForAreas("CLI", "Server", "Agents");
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
  expect(tools.map(({ name }) => name).sort()).toEqual([
    "add",
    "list",
    "read",
    "update",
  ]);
  const refused = await oldEditor.callTool("list", {});
  expect(refused.isError).toBe(true);

  // The terminal goes on with the code of the MCP server.
  const login = () => machine.runJson(path, "login");
  const { url, userCode } = getSignIn(await login());
  expect(refused.text).toContain(url);
  expect(refused.text).toMatch(getCodePattern(userCode));
  await signUp(page, url);
  await allowCode(page, userCode);
  await runWhenAllowed(login);

  const list = await oldEditor.callTool("list", {});
  expect(list.isError).toBe(false);
  expect(list.text).toContain("ui/dialog");
  expect(list.text).toContain(BETA_NOTICE);
  expect(await oldEditor.close()).toEqual({ code: 0, wrongLines: [] });
  expect(readFolder(path)).toEqual(files);

  using newEditor = await startMcp(machine, "2026-07-28");
  const added = await newEditor.callTool("add", {
    names: ["ui/dialog"],
    project: path,
  });
  expect(added.isError).toBe(false);
  expect(added.text).toContain(BETA_NOTICE);
  expect(await newEditor.close()).toEqual({ code: 0, wrongLines: [] });

  // It never installs. The agent runs the commands of the answer.
  expect(readFile(path, "package.json")).toBe(files["package.json"]);
  const commands = added.text.match(/^pnpm add .+$/gm) ?? [];
  expect(commands).not.toEqual([]);
  for (const command of commands) {
    execFileSync(command, { cwd: path, shell: true, stdio: "pipe" });
  }

  writeFile(path, "src/App.tsx", viteApp);
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});
