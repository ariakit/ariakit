import { rmSync } from "node:fs";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { formatConfig } from "./config.ts";
import { planAdd } from "./plan-add.ts";
import type { AddOptions, FileId } from "./protocol.ts";
import { createProject, readAll } from "./test-utils/project.ts";
import type { TestFolder } from "./test-utils/project.ts";
import { startSignedInServer } from "./test-utils/sign-in.ts";
import { createUpdateProject } from "./test-utils/update-project.ts";

/** Makes a plan that must work, and checks that nothing changes. */
async function getPlan(
  { path: project }: TestFolder,
  options: Pick<AddOptions, "client" | "names">,
) {
  const result = await planAdd({ ...options, project });
  if (!result.ok) throw new Error(result.message);
  return result.value;
}

test("changes nothing, and has the texts of all files", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const before = readAll(project);
  const plan = await getPlan(project, { client: "cli", names: ["dialog"] });
  expect(readAll(project)).toEqual(before);
  expect(plan).toMatchObject({ from: null, to: "2026-12-15", remove: [] });
  expect(plan.write).toContainEqual({
    path: "src/index.css",
    text: expect.stringContaining('@import "./components/ui/index.css";'),
    before: before["src/index.css"],
  });
});

test.each([
  ["ui/button", "button.tsx, dialog.tsx", "ui/button to ariakit/button"],
  // It brings the button too, but nobody asked for that.
  ["ui/dialog", "dialog.tsx, button.tsx", "ui/dialog to ariakit/dialog"],
] as const)(
  "says how to use our %s in place of the one that is there",
  async (name, list, change) => {
    await using _context = await startSignedInServer({ plus: true });
    using project = createProject("vite");
    project.write("src/components/ui/button.tsx", "");
    project.write("src/components/ui/dialog.tsx", "");
    const plan = await getPlan(project, { client: "mcp", names: [name] });
    const message = `src/components/ui already has ${list}, so our files go into src/components/ariakit. To use ours in place of yours, change your imports outside of src/components/ui, such as ${change}. Some props differ, so run your type check after that.`;
    const path = "src/components/ariakit";
    expect(plan.notes).toEqual([{ code: "FOLDER", path, message }]);
    const [, to] = change.split(" to ");
    expect(plan.write.map((file) => file.path)).toContain(
      `src/components/${to}.tsx`,
    );
  },
);

test("needs one request, and asks for the version of the project", async () => {
  await using context = await startSignedInServer();
  using project = createProject("vite");
  const names = ["ui/button"];
  const getPaths = async () => {
    context.server.requests.length = 0;
    const plan = await getPlan(project, { client: "cli", names });
    const paths = context.server.requests.map(({ path }) => path);
    return { plan, paths };
  };
  const files = "/api/cli/v1/files?";
  const search = "names=ui%2Fbutton";
  const { plan, paths } = await getPaths();
  expect(paths).toEqual([`${files}${search}`]);
  for (const { path, text } of plan.write) {
    project.write(path, text);
  }
  const second = await getPaths();
  expect(second.paths).toEqual([`${files}version=2026-12-15&${search}`]);
  expect(second.plan).toMatchObject({ from: "2026-12-15", write: [] });
});

test.each([
  ["ui/separator", ["ui/separator"], "needs Ariakit Plus, so it is left out"],
  [
    "both",
    ["ui/dialog", "ui/separator"],
    "need Ariakit Plus, so they are left out",
  ],
])("says what it leaves out of all components (%s)", async (_, names, text) => {
  await using context = await startSignedInServer();
  const { server } = context;
  using project = createProject("vite");
  const getItems = async () => {
    const names = ["ui/*"];
    const plan = await getPlan(project, { client: "cli", names });
    const { items, notes } = plan;
    return { names: items.map((item) => item.name), notes };
  };
  const all = await getItems();
  expect(all.names).toEqual(expect.arrayContaining(names));
  expect(all.notes).toEqual([]);

  server.lockedIds = names.map(
    (name): FileId => `components/${name.slice(3)}.tsx`,
  );
  const free = await getItems();
  expect(free.names).toEqual(all.names.filter((name) => !names.includes(name)));
  const message = `${names.join(", ")} ${text}.`;
  expect(free.notes).toEqual([{ code: "PLUS", message }]);

  server.plus = true;
  expect(await getItems()).toEqual(all);
});

test("forgets the version of a file that it writes again", async () => {
  await using _context = await startSignedInServer();
  const button = "components/button.tsx";
  const separator = "components/separator.tsx";
  const version = "2026-12-15";
  using project = createUpdateProject({ version, ids: [button, separator] });
  const pinned = { [button]: "2026-12-01", [separator]: "2026-12-01" };
  const config = formatConfig({ ...project.readConfig(), pinned });
  project.write("ariakit.json", config);
  const getConfig = async () => {
    const names = ["ui/button"];
    const plan = await getPlan(project, { client: "cli", names });
    return plan.write.find(({ path }) => path === "ariakit.json")?.text;
  };
  expect(await getConfig()).toBeUndefined();
  rmSync(join(project.path, project.getPath(button)));
  expect(JSON.parse((await getConfig()) ?? "")).toMatchObject({
    pinned: { [separator]: "2026-12-01" },
  });
  expect(await getConfig()).not.toContain(`"${button}": "2026-12-01"`);
});

test("an example of the MCP server is only for its components", async () => {
  await using _context = await startSignedInServer({ plus: true });
  using project = createProject("vite");
  const names = ["dialog", "code-block"];
  const plan = await getPlan(project, { client: "mcp", names });
  const paths = plan.write.map(({ path }) => path);
  expect(paths).toContain("src/components/ui/dialog.tsx");
  expect(paths.filter((path) => path.includes("example"))).toEqual([]);
  expect(plan.items.map((item) => item.example)).toEqual([
    undefined,
    undefined,
  ]);
  // The note is about the file of the example.
  expect(plan.notes).toEqual([]);
});

test("says how to use an example with the framework", async () => {
  await using _context = await startSignedInServer();
  const options = { client: "cli" as const, names: ["code-block"] };
  using vite = createProject("vite");
  expect((await getPlan(vite, options)).notes).toEqual([
    { code: "NOTE", message: expect.stringMatching(/ on the server, and /) },
  ]);
  using next = createProject("next");
  expect((await getPlan(next, options)).notes).toEqual([
    { code: "NOTE", message: expect.stringContaining('"use cache"') },
  ]);
});

test("our own stylesheet cannot get our styles", async () => {
  await using _context = await startSignedInServer({ plus: true });
  using project = createProject("vite");
  const options = { client: "cli" as const, names: ["ui/button"] };
  for (const { path, text } of (await getPlan(project, options)).write) {
    project.write(path, text);
  }
  const config = JSON.parse(project.read("ariakit.json"));
  const css = "./src/components/ui/index.css";
  project.write("ariakit.json", JSON.stringify({ ...config, css }));
  for (const client of ["cli", "mcp"] as const) {
    const params = { ...options, client, project: project.path };
    expect(await planAdd(params)).toMatchObject({
      ok: false,
      code: "CONFIG",
      message: `ariakit.json has ${css} as the stylesheet, but this is a file of ours. Change "css" to the stylesheet that your app loads.`,
    });
  }
});

test("the license says if an example needs Plus", async () => {
  await using context = await startSignedInServer();
  using project = createProject("vite");
  const options = {
    names: ["dialog/wizard", "ui/dialog"],
    project: project.path,
  };
  expect(await planAdd({ ...options, client: "cli" })).toMatchObject({
    ok: false,
    code: "PLUS",
  });
  context.server.plus = true;
  const { items } = await getPlan(project, { ...options, client: "cli" });
  expect(items).toMatchObject([
    { name: "dialog/wizard", license: "Ariakit Plus" },
    { name: "ui/dialog", license: "MIT" },
  ]);
});

test("a component that needs Plus is refused, also for an agent", async () => {
  await using context = await startSignedInServer();
  const { server } = context;
  server.lockedIds = [
    "components/separator.tsx",
    "components/separator.styles.ts",
  ];
  using project = createProject("vite");
  const options = {
    names: ["ui/separator", "ui/dialog"],
    project: project.path,
    client: "cli" as const,
  };
  expect(await planAdd(options)).toMatchObject({
    ok: false,
    code: "PLUS",
    data: { command: "npx ariakit@latest add ui/dialog" },
  });
  // It gets no file of the example, but the component of it.
  const agent = { names: ["dialog/side-sheet"], client: "mcp" as const };
  expect(await planAdd({ ...options, ...agent })).toMatchObject({
    ok: false,
    code: "PLUS",
  });
  server.plus = true;
  const { items } = await getPlan(project, options);
  expect(items).toMatchObject([
    { name: "ui/separator", license: "Ariakit Plus" },
    { name: "ui/dialog", license: "MIT" },
  ]);
});

test.each([
  ["packages", "clava", "wrong"],
  ["requires", "react", "wrong"],
  // No version fits it.
  ["requires", "react", "<0"],
] as const)(
  "a wrong range in %s is a mistake of the server: %s@%s",
  async (field, name, range) => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    // The range is read only for a package that the project has.
    const { dependencies, ...rest } = JSON.parse(project.read("package.json"));
    const text = {
      ...rest,
      dependencies: { ...dependencies, clava: "^0.7.0" },
    };
    project.write("package.json", JSON.stringify(text));
    const { fetch } = globalThis;
    using _spy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url, init) => {
        const response = await fetch(url, init);
        const answer = await response.json();
        answer.manifest[field][name] = range;
        return Response.json(answer, response);
      });
    const result = await planAdd({
      client: "cli",
      names: ["ui/button"],
      project: project.path,
    });
    expect(result).toMatchObject({
      ok: false,
      code: "SERVER",
      message: `The server sent a wrong package: ${name}@${range}.`,
    });
  },
);

test("the signal ends the request", async () => {
  await using context = await startSignedInServer();
  using project = createProject("vite");
  const { server } = context;
  server.heldPath = "/api/cli/v1/files";
  const controller = new AbortController();
  const plan = planAdd({
    client: "mcp",
    names: ["dialog"],
    project: project.path,
    signal: controller.signal,
  });
  await expect.poll(() => server.requests).toHaveLength(1);
  const reason = new Error("The editor closed");
  controller.abort(reason);
  await expect(plan).rejects.toBe(reason);
});
