import { PassThrough } from "node:stream";
import { setTimeout as wait } from "node:timers/promises";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { describe, expect, test, vi } from "vitest";
import { changeProject } from "../change-project.ts";
import { formatConfig } from "../config.ts";
import { readProject } from "../project.ts";
import type { Plan, ProjectConfig, Result } from "../protocol.ts";
import { getDocs, getList } from "../requests.ts";
import { continueSignIn } from "../sign-in.ts";
import { getVersion } from "../test-utils/fixtures.ts";
import {
  createFolder,
  createProject,
  installPackage,
  readAll,
} from "../test-utils/project.ts";
import { startSignInServer } from "../test-utils/sign-in.ts";
import { getByteLength, MAX_ANSWER_BYTES } from "./pages.ts";
import type { ServerParams } from "./server.ts";
import { startServer } from "./start.ts";
import type { TestClientOptions } from "./test-client.ts";
import { standards, TestClient } from "./test-client.ts";
import { getTestPlan, getTestProject } from "./test-plan.ts";

const functions: ServerParams = {
  getList,
  getDocs,
  readProject,
  planAdd: async () => ({ ok: true, value: getTestPlan() }),
  changeProject: ({ plan }) => plan(),
  siteUrl: "https://next.ariakit.com",
};

/** The settings of a project with an older version. */
const projectConfig: ProjectConfig = {
  format: 1,
  version: "2026-12-01",
  css: "app/globals.css",
  earlier: [],
  folders: {
    examples: "app/parts",
    components: "app/ui",
    styles: "app/ui",
    utils: "app/ui/lib",
  },
  endings: "keep",
  useClient: true,
  files: [],
};

/** Connects an editor to a server in this process. */
async function openClient(
  options: TestClientOptions,
  params: Partial<ServerParams> = {},
): Promise<TestClient & AsyncDisposable> {
  const input = new PassThrough();
  const output = new PassThrough();
  const transport = new StdioServerTransport(input, output);
  const server = startServer({ ...functions, ...params }, transport);
  const client = new TestClient(input, output, options);
  await client.open();
  return Object.assign(client, {
    [Symbol.asyncDispose]: () => server.close(),
  });
}

describe.for(standards)("with the standard %s", (standard) => {
  test("the server says what it is and has its tools", async () => {
    await using site = await startSignInServer();
    await using client = await openClient({
      standard,
    });
    const { tools } = await client.request("tools/list");
    expect(tools).toMatchObject([
      {
        name: "list",
        annotations: { readOnlyHint: true, openWorldHint: true },
        inputSchema: { properties: { group: {}, project: {} } },
      },
      {
        name: "read",
        annotations: { readOnlyHint: true, openWorldHint: true },
        inputSchema: {
          properties: { name: {}, part: {}, page: {}, project: {} },
          required: ["name"],
        },
      },
      {
        name: "add",
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
        inputSchema: {
          properties: {
            names: { type: "array", items: { type: "string" } },
            project: {},
            css: {},
            folders: {},
          },
          required: ["names", "project"],
        },
      },
    ]);
    // The start needs no network.
    expect(site.getRequests()).toEqual([]);
  });

  test("without a window, the text has the link", async () => {
    await using site = await startSignInServer();
    await using client = await openClient({
      standard,
    });
    const first = await client.callTool("list");
    expect(first.isError).toBe(true);
    expect(first.text).toContain(
      `${site.server.url}/device?user_code=BCDFGHJK`,
    );
    // The next call goes on with the same code.
    const second = await client.callTool("read", { name: "dialog" });
    expect(second.isError).toBe(true);
    expect(second.text).toContain("Nobody allowed the code BCDFGHJK yet.");
    site.server.signIn = "allowed";
    const { text, isError } = await client.callTool("list");
    expect(isError).toBe(false);
    expect(text).toContain("ui/button: Button");
    expect(client.lines.join()).not.toMatch(/device-code|token-/);
  });

  test("the window has the link, and an allowed sign-in goes on", async () => {
    await using site = await startSignInServer();
    const requests: Record<string, unknown>[] = [];
    await using client = await openClient({
      standard,
      onWindow: (request) => {
        requests.push(request);
        site.server.signIn = "allowed";
        return "accept";
      },
    });
    const { text, isError } = await client.callTool("list");
    expect(isError).toBe(false);
    expect(text).toContain("ui/button: Button");
    expect(requests).toMatchObject([
      {
        mode: "url",
        message: "Sign in to Ariakit. The page must show the code BCDFGHJK.",
        url: `${site.server.url}/device?user_code=BCDFGHJK`,
      },
    ]);
    expect(client.lines.join()).not.toMatch(/device-code|token-/);
  });

  test.for(["accept", "decline", "cancel"])(
    "after a window with %s and no sign-in, the text has the link",
    async (action) => {
      await using site = await startSignInServer();
      let windows = 0;
      await using client = await openClient({
        standard,
        onWindow: () => {
          windows++;
          return action;
        },
      });
      const { text, isError } = await client.callTool("list");
      expect(isError).toBe(true);
      expect(text).toContain(`${site.server.url}/device?user_code=BCDFGHJK`);
      // The person knows the window now, so the next call has only the text.
      const second = await client.callTool("list");
      expect(second.text).toContain("Nobody allowed the code BCDFGHJK yet.");
      expect(windows).toBe(1);
    },
  );

  test("two calls at the same time open one window", async () => {
    await using _site = await startSignInServer();
    let windows = 0;
    await getList({ client: "mcp" });
    await using client = await openClient({
      standard,
      onWindow: () => {
        windows++;
        return "decline";
      },
    });
    const [first, second] = await Promise.all([
      client.callTool("list"),
      client.callTool("read", { name: "dialog" }),
    ]);
    expect(first).toEqual(second);
    expect(first?.text).toContain("BCDFGHJK");
    expect(windows).toBe(1);
  });

  test("a call that the editor stops ends its requests", async () => {
    let signal: AbortSignal | undefined;
    await using client = await openClient(
      { standard },
      {
        getList(options) {
          signal = options.signal;
          return new Promise(() => {});
        },
      },
    );
    // Nobody gets the answer.
    void client.callTool("list");
    await expect.poll(() => signal?.aborted).toBe(false);
    client.stopCall();
    await expect.poll(() => signal?.aborted).toBe(true);
  });

  test("a wrong input has a text of ours", async () => {
    await using client = await openClient({
      standard,
    });
    const input = { part: "code", page: 0, project: "~/shop" };
    const { text, isError } = await client.callTool("read", input);
    expect(isError).toBe(true);
    expect(text).toMatchInlineSnapshot(`
      "The input "name" is missing. A name from list, such as "dialog/side-sheet" or "ui/button".
      The input "part" is wrong. "docs" (default) or "source".
      The input "page" is wrong. The part of a long text, from 1. The answer says when there is a next one.
      The input "project" is wrong. The absolute path of the folder with the package.json of the app. With it, the answer fits the Ariakit version of the project."
    `);
  });
});

test("an agent reads what each tool and each input is for", async () => {
  await using client = await openClient({ standard: "2025-11-25" });
  expect(await client.request("tools/list")).toMatchInlineSnapshot(`
    {
      "tools": [
        {
          "annotations": {
            "openWorldHint": true,
            "readOnlyHint": true,
          },
          "description": "List the Ariakit examples and components for React. Call it first, and once. Without a group, it returns all names and titles. With a group, such as "dialog", it also says when to use each one. The group "ui" has the components alone, without an example. Pass a name from this list to read or add.",
          "inputSchema": {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "properties": {
              "group": {
                "description": "The first part of a name, such as "dialog", "tabs", or "ui".",
                "type": "string",
              },
              "project": {
                "description": "The absolute path of the folder with the package.json of the app. With it, the answer fits the Ariakit version of the project.",
                "maxLength": 1000,
                "type": "string",
              },
            },
            "type": "object",
          },
          "name": "list",
          "title": "List Ariakit examples and components",
        },
        {
          "annotations": {
            "openWorldHint": true,
            "readOnlyHint": true,
          },
          "description": "Read one Ariakit example or component for React. The part "docs" explains when to use it, its components and props, and its accessibility. The part "source" is the code. Read the docs before you write your own code with an Ariakit component. To put the components into the project, call add. Do not copy them by hand.",
          "inputSchema": {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "properties": {
              "name": {
                "description": "A name from list, such as "dialog/side-sheet" or "ui/button".",
                "type": "string",
              },
              "page": {
                "default": 1,
                "description": "The part of a long text, from 1. The answer says when there is a next one.",
                "maximum": 9007199254740991,
                "minimum": 1,
                "type": "integer",
              },
              "part": {
                "default": "docs",
                "description": ""docs" (default) or "source".",
                "enum": [
                  "docs",
                  "source",
                ],
                "type": "string",
              },
              "project": {
                "description": "The absolute path of the folder with the package.json of the app. With it, the answer fits the Ariakit version of the project.",
                "maxLength": 1000,
                "type": "string",
              },
            },
            "required": [
              "name",
            ],
            "type": "object",
          },
          "name": "read",
          "title": "Read an Ariakit example or component",
        },
        {
          "annotations": {
            "destructiveHint": false,
            "idempotentHint": true,
            "openWorldHint": true,
            "readOnlyHint": false,
          },
          "description": "Add Ariakit components to a React project. It creates the component files with everything that they need, and one import in the stylesheet of the project. For the name of an example, it adds the components that the example uses, and not the example. It never replaces a file. It does not install npm packages: the answer has the command, and you run it next.",
          "inputSchema": {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "properties": {
              "css": {
                "description": "The stylesheet that imports Tailwind CSS, as a path from the project folder. Only when add asks for it.",
                "type": "string",
              },
              "folders": {
                "additionalProperties": false,
                "description": "Other folders for the components, styles, utils, or examples, as paths from the project folder, such as { "components": "src/ui" }. Only before the first add.",
                "properties": {
                  "components": {
                    "type": "string",
                  },
                  "examples": {
                    "type": "string",
                  },
                  "styles": {
                    "type": "string",
                  },
                  "utils": {
                    "type": "string",
                  },
                },
                "type": "object",
              },
              "names": {
                "description": "Names from list, such as ["ui/button", "ui/dialog"].",
                "items": {
                  "description": "A name from list, such as "dialog/side-sheet" or "ui/button".",
                  "type": "string",
                },
                "minItems": 1,
                "type": "array",
              },
              "project": {
                "description": "The absolute path of the folder with the package.json of the app. In a monorepo, the folder of the app and not the root. In a Git worktree, the folder of the worktree.",
                "maxLength": 1000,
                "type": "string",
              },
            },
            "required": [
              "names",
              "project",
            ],
            "type": "object",
          },
          "name": "add",
          "title": "Add Ariakit components",
        },
      ],
    }
  `);
});

describe("a site that does not answer", () => {
  test("the call ends before the editor gives up", async () => {
    await using site = await startSignInServer();
    site.writeLogin({ token: site.server.addLogin() });
    site.server.heldPath = "/api/cli/v1/list";
    await using client = await openClient(
      { standard: "2026-07-28" },
      { callTimeout: 100 },
    );
    const { text, isError } = await client.callTool("list");
    expect(isError).toBe(true);
    expect(text).toMatchInlineSnapshot(`
      "Cannot reach https://next.ariakit.com (no answer in time).
      Ariakit needs the network. Call this tool again. If it fails again, tell the user."
    `);
  });

  test("the window and the requests share the time", async () => {
    await using site = await startSignInServer();
    const { server } = site;
    server.heldPath = "/api/auth/device/code";
    await using client = await openClient(
      {
        standard: "2025-11-25",
        async onWindow() {
          await wait(1000);
          server.signIn = "allowed";
          server.heldPath = "/api/cli/v1/list";
          return "accept";
        },
      },
      { callTimeout: 2500 },
    );
    const start = performance.now();
    const answer = client.callTool("list");
    await wait(500);
    server.heldPath = null;
    expect((await answer).text).toContain("no answer in time");
    // 500 for the code, 1000 in the window, and the last 1000 for the list.
    const time = performance.now() - start;
    expect(time).toBeGreaterThan(2400);
    expect(time).toBeLessThan(3300);
  });

  test("the window closes when the time is over", async () => {
    await using _site = await startSignInServer();
    const onWindow = vi.fn(() => new Promise<string>(() => {}));
    await using client = await openClient(
      { standard: "2025-11-25", onWindow },
      { callTimeout: 1000 },
    );
    const { text } = await client.callTool("list");
    expect(onWindow).toHaveBeenCalledOnce();
    expect(text).toContain("BCDFGHJK");
  });

  // The check of a code goes on after the end of the time, so that no login is
  // lost.
  test.for(standards)(
    "no window opens when the time is over, with %s",
    async (standard) => {
      await using site = await startSignInServer();
      await using first = await openClient({ standard });
      await first.callTool("list");
      site.server.heldPath = "/api/auth/device/token";
      const onWindow = vi.fn(() => "decline");
      await using client = await openClient(
        { standard, onWindow },
        { callTimeout: 1000 },
      );
      const answer = client.callTool("list");
      await expect
        .poll(() => site.getRequests())
        .toContain("POST /api/auth/device/token");
      await wait(1300);
      site.server.heldPath = null;
      expect((await answer).text).toContain("BCDFGHJK");
      expect(onWindow).not.toHaveBeenCalled();
      // The next call is in time, so it can still show the window.
      await client.callTool("list");
      expect(onWindow).toHaveBeenCalledOnce();
    },
  );
});

describe("the tools that change a project", () => {
  const project = "/Users/ada/shop";
  const signal = expect.any(AbortSignal);

  /** Stand-ins, with a record of each call. There is no folder. */
  const getSpies = () => ({
    readProject: () => ({ ok: true, value: getTestProject(project) }) as const,
    planAdd: vi.fn(functions.planAdd),
    changeProject: vi.fn(functions.changeProject),
  });

  test("add passes its inputs, and never installs", async () => {
    const params = getSpies();
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const folders = { components: "src/ui" };
    const { text, isError } = await client.callTool("add", {
      names: ["ui/Button", "https://next.ariakit.com/react/recipes/dialog/"],
      project,
      css: "src/index.css",
      folders,
    });
    expect(isError).toBe(false);
    expect(text).toContain(`Added ui/button to ${project}`);
    expect(params.planAdd).toHaveBeenCalledExactlyOnceWith({
      client: "mcp",
      names: ["ui/button", "dialog"],
      project,
      css: "src/index.css",
      folders,
      signal,
    });
    const [change] = params.changeProject.mock.lastCall ?? [];
    expect(change).toMatchObject({ project, signal });
    expect(change).not.toHaveProperty("install");
  });

  test("add takes one name as a text", async () => {
    const params = getSpies();
    await using client = await openClient({ standard: "2026-07-28" }, params);
    await client.callTool("add", { names: "ui/button", project });
    expect(params.planAdd).toHaveBeenCalledExactlyOnceWith({
      client: "mcp",
      names: ["ui/button"],
      project,
      signal,
    });
  });

  test("after its time, the text has a command with all inputs", async () => {
    const params: Partial<ServerParams> = {
      ...getSpies(),
      changeProject({ signal }) {
        const { promise, reject } = Promise.withResolvers<never>();
        signal?.addEventListener("abort", () => reject(signal.reason));
        return promise;
      },
      callTimeout: 100,
    };
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const { text } = await client.callTool("add", {
      names: ["ui/button", "dialog"],
      project,
      css: "src/app.css",
      // The text has no control characters.
      folders: { components: "src/ui", utils: "src/lib\u001b" },
    });
    const command =
      "npx ariakit@latest add ui/button dialog --cwd /Users/ada/shop --css src/app.css --folder components=src/ui --folder utils=src/lib";
    // The one with the character has quotes, and Windows has other ones.
    expect(text.replaceAll(/["']/g, "").endsWith(`: ${command}`)).toBe(true);
  });

  test("an answer names all files that could not go back", async () => {
    const files = Array.from({ length: 900 }, (_, i) => `src/ui/file-${i}.tsx`);
    const paths = files.map(
      (path) => `${path} (its old text is in ${path}-old)`,
    );
    const message = `These files could not be put back: ${paths.join(", ")}.`;
    const params: Partial<ServerParams> = {
      ...getSpies(),
      changeProject: async () => ({ ok: false, code: "WRITE", message }),
    };
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const input = { names: "ui/button", project };
    const { text, isError } = await client.callTool("add", input);
    expect(isError).toBe(true);
    expect(getByteLength(text)).toBeGreaterThan(MAX_ANSWER_BYTES);
    expect(text.startsWith(`${message}\nIf files could not be`)).toBe(true);
  });

  test("a plan cannot control a terminal", async () => {
    const message = "Use Frame.\u001b[2J\u009b";
    const notes = [{ code: "GONE" as const, message }];
    const value = getTestPlan({ notes });
    const planAdd = async () => ({ ok: true, value }) as const;
    const params = { ...getSpies(), planAdd };
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const input = { names: "ui/button", project };
    const { text } = await client.callTool("add", input);
    expect(text).toContain("\nUse Frame.[2J\n");
  });

  test("a wrong input has a text of ours, and nothing runs", async () => {
    const params = getSpies();
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const add = await client.callTool("add", {
      names: [],
      project: "shop",
      css: "../index.css",
      folders: { lib: "src/lib" },
    });
    expect(add.isError).toBe(true);
    expect(add.text).toMatchInlineSnapshot(`
      "The input "names" is wrong. Names from list, such as ["ui/button", "ui/dialog"].
      The input "project" is wrong. The absolute path of the folder with the package.json of the app. In a monorepo, the folder of the app and not the root. In a Git worktree, the folder of the worktree.
      The input "css" is wrong. The stylesheet that imports Tailwind CSS, as a path from the project folder. Only when add asks for it.
      The input "folders" is wrong. Other folders for the components, styles, utils, or examples, as paths from the project folder, such as { "components": "src/ui" }. Only before the first add."
    `);
    expect(params.planAdd).not.toHaveBeenCalled();
  });
});

describe("the changes in a folder", () => {
  function createProject() {
    const folder = createFolder();
    folder.write("package.json", "{}\n");
    folder.write("src/index.css", "a {}\n");
    return folder;
  }

  /** A plan that changes the stylesheet. */
  function getResult(project: string): Result<Plan> {
    const write = [{ path: "src/index.css", text: "b {}\n", before: "a {}\n" }];
    return { ok: true, value: getTestPlan({ project, write }) };
  }

  test("a call that takes too long changes nothing", async () => {
    using folder = createProject();
    const before = readAll(folder);
    const project = folder.path;
    // The command has quotes for the path, and Windows has other ones.
    const getText = ({ text }: { text: string }) =>
      text
        .replaceAll(project, "<project>")
        .replace(/["'](<project>)["']/, "$1");
    const calls: Array<Promise<unknown>> = [];
    let isPlanDone = false;
    // Such as a check of a sign-in code, which no signal stops.
    const plan = async () => {
      await wait(600);
      isPlanDone = true;
      return getResult(project);
    };
    await using client = await openClient(
      { standard: "2026-07-28" },
      {
        changeProject,
        planAdd: plan,
        callTimeout: 200,
        onCall: (call) => calls.push(call),
      },
    );
    const input = { names: ["ui/button", "dialog"], project };
    const add = await client.callTool("add", input);
    expect(add.isError).toBe(true);
    expect(getText(add)).toMatchInlineSnapshot(`
      "There was no result in time. This tool changed nothing.
      Call this tool again. If it fails again, ask the user to run this in the terminal, where it can take longer: npx ariakit@latest add ui/button dialog --cwd <project>"
    `);
    // The server waits for it before it ends.
    expect(isPlanDone).toBe(false);
    await Promise.allSettled(calls);
    expect(isPlanDone).toBe(true);

    expect(readAll(folder)).toEqual(before);
  });

  test("a file that a person changes in the meantime stays", async () => {
    using folder = createProject();
    const project = folder.path;
    await using client = await openClient(
      { standard: "2026-07-28" },
      {
        changeProject,
        async planAdd() {
          folder.write("src/index.css", "c {}\n");
          return getResult(project);
        },
      },
    );
    const input = { names: "ui/button", project };
    expect(await client.callTool("add", input)).toEqual({
      text: "src/index.css changed in the meantime, so nothing was written.\nCall this tool again.",
      isError: true,
    });
    expect(folder.read("src/index.css")).toBe("c {}\n");
  });

  test.for(standards)(
    "after a call that the person stops, the next one works (%s)",
    async (standard) => {
      using folder = createProject();
      const project = folder.path;
      const planAdd = vi
        .fn<ServerParams["planAdd"]>()
        .mockResolvedValue(getResult(project))
        .mockReturnValueOnce(new Promise(() => {}));
      await using client = await openClient(
        { standard },
        { changeProject, planAdd },
      );
      const input = { names: "ui/button", project };
      void client.callTool("add", input);
      await vi.waitFor(() => expect(planAdd).toHaveBeenCalledOnce());
      client.stopCall();
      expect(await client.callTool("add", input)).toMatchObject({
        isError: false,
      });
      expect(folder.read("src/index.css")).toBe("b {}\n");
    },
  );
});

test("a window that nobody clicks does not hold the call", async () => {
  await using _site = await startSignInServer();
  const onWindow = () => new Promise<string>(() => {});
  await using client = await openClient(
    { standard: "2025-11-25", onWindow },
    { windowTimeout: 50 },
  );
  const { text, isError } = await client.callTool("list");
  expect(isError).toBe(true);
  expect(text).toContain("BCDFGHJK");
});

test("an error that we did not expect has a text too", async () => {
  using consoleError = vi.spyOn(console, "error").mockReturnValue();
  // Such as one with a part of an answer of our server.
  const error = new Error("The list is not iterable\u001b[2J\u009b");
  await using client = await openClient(
    { standard: "2026-07-28" },
    { getList: () => Promise.reject(error) },
  );
  const { text, isError } = await client.callTool("list");
  expect(isError).toBe(true);
  expect(text).toMatchInlineSnapshot(`
    "The Ariakit MCP server has a problem: The list is not iterable[2J
    Call this tool again. If it fails again, tell the user."
  `);
  expect(consoleError).toHaveBeenCalledExactlyOnceWith(error);
});

test("an error of the server cannot control a terminal", async () => {
  const message = "Something\u001b[2J\u009b went wrong.\r";
  await using client = await openClient(
    { standard: "2026-07-28" },
    { getList: async () => ({ ok: false, code: "SERVER", message }) },
  );
  const { text, isError } = await client.callTool("list");
  expect(isError).toBe(true);
  expect(text).toMatchInlineSnapshot(`
    "Something[2J went wrong.
    Call this tool again in a minute. If it fails again, tell the user."
  `);
});

test("a login file that nobody can write has a text of its own", async () => {
  await using _site = await startSignInServer();
  using home = createFolder();
  // The folder of the login file cannot be there.
  home.write("ariakit", "");
  vi.stubEnv("XDG_CONFIG_HOME", home.path);
  await using client = await openClient({ standard: "2026-07-28" });
  const { text, isError } = await client.callTool("list");
  expect(isError).toBe(true);
  expect(text.replace(home.path, "/Users/ada/.config")).toMatchInlineSnapshot(`
    "Cannot read or write /Users/ada/.config/ariakit (EEXIST).
    Ask the user to look at this. Then call this tool again."
  `);
});

test("the command line goes on with the code of the server", async () => {
  await using site = await startSignInServer();
  await using client = await openClient({ standard: "2026-07-28" });
  const { text } = await client.callTool("list");
  const result = await continueSignIn("cli");
  if (result.ok || result.code !== "SIGN_IN") {
    throw new Error("Expected an open sign-in");
  }
  expect(text).toContain(result.data.url);
  site.server.signIn = "allowed";
  expect(await continueSignIn("cli")).toMatchObject({ ok: true });
  expect(await client.callTool("list")).toMatchObject({ isError: false });
});

test("a project gets its version and its imports", async () => {
  await using site = await startSignInServer();
  site.writeLogin({ token: site.server.addLogin() });
  await using client = await openClient({ standard: "2026-07-28" });
  using folder = createProject("next");
  const project = folder.path;
  folder.write("ariakit.json", formatConfig(projectConfig));
  const list = await client.callTool("list", { project });
  expect(list.text).toContain(
    "Ariakit 2026-12-01, the version of this project",
  );
  expect(list.text).not.toContain("ui/button-group");
  const input = { name: "dialog", part: "source", project };
  const { text } = await client.callTool("read", input);
  expect(text).toContain("Ariakit 2026-12-01, the version of this project");
  expect(text).toContain("// app/parts/dialog-example.tsx\n");
  expect(text).toContain('from "../ui/button.tsx";');
  const wrong = await client.callTool("read", { name: "dialogs", project });
  expect(wrong.text).toContain(
    `Call list({ "project": ${JSON.stringify(project)} }) for all names.`,
  );
  folder.write("ariakit.json", "{");
  const broken = await client.callTool("list", { project });
  expect(broken.isError).toBe(true);
  expect(broken.text).toContain("ariakit.json is broken. Line 1: ");
});

test("a project without ariakit.json gets the imports that add writes", async () => {
  await using site = await startSignInServer();
  site.writeLogin({ token: site.server.addLogin() });
  await using client = await openClient({ standard: "2026-07-28" });
  using folder = createProject("next");
  const input = { name: "code-block", part: "source", project: folder.path };
  const { text } = await client.callTool("read", input);
  expect(text).toContain(
    "Ariakit 2026-12-15, the newest version, because this project has no ariakit.json",
  );
  expect(text).toContain("// components/code-block-example/index.tsx\n");
  expect(text).toContain('"use client";');
  expect(text).toContain('in a function with "use cache"');
});

test("a project with packages that are too old can read", async () => {
  await using site = await startSignInServer();
  site.writeLogin({ token: site.server.addLogin() });
  await using client = await openClient({ standard: "2026-07-28" });
  using folder = createProject("next");
  // Here, add stops.
  installPackage(folder, "react", "17.0.2");
  installPackage(folder, "tailwindcss", "3.4.17");
  const project = folder.path;
  const input = { name: "ui/button", part: "source", project };
  const list = await client.callTool("list", { project });
  const read = await client.callTool("read", input);
  expect([list.isError, read.isError]).toEqual([false, false]);
  expect(read.text).toContain("// components/ui/button.tsx\n");
});

test("ariakit.json can break while a call waits for the server", async () => {
  await using site = await startSignInServer();
  site.writeLogin({ token: site.server.addLogin() });
  site.server.heldPath = "/api/cli/v1/docs";
  await using client = await openClient({ standard: "2026-07-28" });
  using folder = createProject("next");
  folder.write("ariakit.json", formatConfig(projectConfig));
  const input = { name: "dialog", part: "source", project: folder.path };
  const result = client.callTool("read", input);
  await expect.poll(() => site.server.requests).toHaveLength(1);
  folder.write("ariakit.json", "{");
  site.server.heldPath = null;
  const { text } = await result;
  expect(text).toContain("Ariakit 2026-12-01, the version of this project");
  expect(text).toContain("// app/parts/dialog-example.tsx\n");
});

test("a very long project does not make an answer too long", async () => {
  await using site = await startSignInServer();
  site.writeLogin({ token: site.server.addLogin() });
  await using client = await openClient({ standard: "2026-07-28" });
  const read = (project: string) =>
    client.callTool("read", { name: "dialog", project });
  const tooLong = await read("/".repeat(12_000));
  expect(tooLong.isError).toBe(true);
  expect(tooLong.text).toMatch(/^The input "project" is wrong\. /);
  using folder = createProject("next");
  const slashes = "/".repeat(400);
  const { text } = await read(`${slashes}${folder.path}${slashes}`);
  expect(text).toContain(`"project": ${JSON.stringify(folder.path)} })`);
  expect(text).not.toContain("//tmp");
});

test("a wrong folder is an error, also without a sign-in", async () => {
  await using site = await startSignInServer();
  await using client = await openClient({ standard: "2026-07-28" });
  using folder = createProject("next");
  const project = `${folder.path}/shop`;
  const answers = [
    await client.callTool("list", { project }),
    await client.callTool("read", { name: "dialog", project }),
  ];
  for (const { text, isError } of answers) {
    expect(isError).toBe(true);
    expect(text.replaceAll(folder.path, "/Users/ada")).toMatchInlineSnapshot(`
      "There is no package.json in /Users/ada/shop.
      The nearest package.json is in /Users/ada. Pass that folder as "project" if it is the app."
    `);
  }
  expect(site.getRequests()).toEqual([]);
});

test("a call with a login makes one request", async () => {
  await using site = await startSignInServer();
  site.writeLogin({ token: site.server.addLogin() });
  await using client = await openClient({ standard: "2026-07-28" });
  await client.callTool("list");
  await client.callTool("read", { name: "dialog" });
  expect(site.getRequests()).toEqual([
    "GET /api/cli/v1/list?",
    "GET /api/cli/v1/docs?name=dialog",
  ]);
});

test("read takes links, capital letters, and old names", async () => {
  await using site = await startSignInServer();
  await using client = await openClient({
    standard: "2026-07-28",
  });
  site.writeLogin({ token: site.server.addLogin() });
  const names = {
    Dialog: "dialog",
    "ui/Button": "ui/button",
    "dialog/drawer": "dialog/side-sheet",
    "/react/recipes/dialog/": "dialog",
    "https://next.ariakit.com/react/recipes/dialog/?a=b": "dialog",
    // The links that the site copies.
    "https://next.ariakit.com/react/recipes/dialog/#dialog": "dialog",
    "https://next.ariakit.com/react/recipes/dialog/#side-sheet":
      "dialog/side-sheet",
    "https://next.ariakit.com/react/previews/dialog/side-sheet/":
      "dialog/side-sheet",
  };
  for (const [input, name] of Object.entries(names)) {
    const { text } = await client.callTool("read", { name: input });
    expect(text).toContain(` "${name}".\n`);
  }
});

test("a link to the page of a component leads to its name", async () => {
  await using site = await startSignInServer();
  site.writeLogin({ token: site.server.addLogin() });
  await using client = await openClient({ standard: "2026-07-28" });
  // Some of these pages have examples with names such as components/separator.
  const name = "https://next.ariakit.com/react/components/button/";
  const { text, isError } = await client.callTool("read", { name });
  expect(isError).toBe(true);
  expect(text).toMatchInlineSnapshot(`
    "Unknown name: components/button
    Similar names: ui/button, ui/button-group
    Call list({}) for all names."
  `);
});

test("null is an input that the agent does not use", async () => {
  await using site = await startSignInServer();
  await using client = await openClient({ standard: "2026-07-28" });
  site.writeLogin({ token: site.server.addLogin() });
  const list = await client.callTool("list", { group: null, project: null });
  expect(list.isError).toBe(false);
  const input = { name: "dialog", part: null, page: null, project: null };
  const { text } = await client.callTool("read", input);
  expect(text).toContain('The docs of the example "dialog".');
  const { text: error } = await client.callTool("read", { name: null });
  expect(error).toContain('The input "name" is missing.');
});

test("each name has docs and a source that fit the limit", async () => {
  await using site = await startSignInServer();
  site.server.plus = true;
  await using client = await openClient({
    standard: "2026-07-28",
  });
  site.writeLogin({ token: site.server.addLogin() });
  const { text: list } = await client.callTool("list");
  const names = [...list.matchAll(/^(\S+): /gm)].flatMap(([, name]) => name);
  const { manifest } = getVersion("2026-12-15");
  expect(names).toEqual(Object.keys(manifest.items));
  for (const name of names) {
    for (const part of ["docs", "source"]) {
      const { text, isError } = await client.callTool("read", { name, part });
      expect(isError, `${name} ${part}`).toBe(false);
      expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
      const isPlus = name === "dialog/wizard" || name === "navigation/steps";
      expect(
        text.includes("\nLicense: Ariakit Plus\n"),
        `${name} ${part}`,
      ).toBe(isPlus && part === "source");
    }
  }
});
