import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { setTimeout as wait } from "node:timers/promises";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { describe, expect, test, vi } from "vitest";
import { changeProject } from "../change-project.ts";
import { formatConfig } from "../config.ts";
import { planAdd } from "../plan-add.ts";
import { readProject } from "../project.ts";
import type {
  Conflict,
  PlanUpdate,
  Plan,
  ProjectConfig,
  Result,
} from "../protocol.ts";
import { getDocs, getGuide, getList } from "../requests.ts";
import { continueSignIn } from "../sign-in.ts";
import { getVersion, TEST_NOTICE } from "../test-utils/fixtures.ts";
import {
  createFolder,
  createProject,
  installPackage,
  readAll,
} from "../test-utils/project.ts";
import {
  startSignInServer,
  startSignedInServer,
} from "../test-utils/sign-in.ts";
import { planUpdate } from "../update.ts";
import { getByteLength, MAX_ANSWER_BYTES } from "./pages.ts";
import type { ServerParams } from "./server.ts";
import { startServer } from "./start.ts";
import type { TestClientOptions } from "./test-client.ts";
import { standards, TestClient } from "./test-client.ts";
import { getTestPlan, getTestProject } from "./test-plan.ts";

const functions: ServerParams = {
  getList,
  getDocs,
  getGuide,
  readProject,
  planAdd: async () => ({ ok: true, value: getTestPlan() }),
  planUpdate: async () => ({ ok: true, value: getTestPlan() }),
  changeProject: ({ plan }) => plan(),
  siteUrl: "https://next.ariakit.com",
};

/** What the first `add` needs. */
const firstInput = {
  css: "src/index.css",
  folders: { components: "src/ui" },
  useClient: false,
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
        name: "guide",
        annotations: { readOnlyHint: true, openWorldHint: true },
        inputSchema: { properties: { topic: {} }, required: ["topic"] },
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
      {
        name: "update",
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: true,
        },
        inputSchema: {
          properties: {
            project: {},
            apply: { type: "boolean" },
            mine: { type: "array", items: { type: "string" } },
            new: { type: "array", items: { type: "string" } },
            version: {},
          },
          required: ["project"],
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
    site.server.plus = true;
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
        site.server.plus = true;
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
        message:
          "Sign in with an account that has Ariakit Plus. The page must show the code BCDFGHJK.",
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

  test("a guide needs a sign-in with Ariakit Plus", async () => {
    await using site = await startSignInServer();
    await using client = await openClient({ standard });
    const input = { topic: "design" };
    const signIn = await client.callTool("guide", input);
    expect(signIn.isError).toBe(true);
    expect(signIn.text).toContain(
      `${site.server.url}/device?user_code=BCDFGHJK`,
    );
    site.server.signIn = "allowed";
    const locked = await client.callTool("guide", input);
    expect(locked.isError).toBe(true);
    expect(locked.text).toBe(
      `The guides need Ariakit Plus.\nAriakit Plus: ${site.server.url}/plus\nWithout a guide, go on with your task.`,
    );
    site.server.plus = true;
    const answer = await client.callTool("guide", input);
    expect(answer).toEqual({
      isError: false,
      text: getVersion("2026-12-15").guides.design?.trimEnd(),
    });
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
      The input "project" is wrong. The absolute path of the folder with the ariakit.json, after the first add. With it, the answer has the Ariakit version and the imports of the project."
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
          "description": "List the Ariakit examples and UI components for React. Call it first, and once. Without a group, it returns all names and titles. With a group, such as "dialog", it also says when to use each one. The group "ui" has the UI components alone, without an example. Pass a name from this list to read or add.",
          "inputSchema": {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "properties": {
              "group": {
                "description": "The first part of a name, such as "dialog", "tabs", or "ui".",
                "maxLength": 1000,
                "type": "string",
              },
              "project": {
                "description": "The absolute path of the folder with the ariakit.json, after the first add. With it, the answer has the Ariakit version and the imports of the project.",
                "maxLength": 1000,
                "type": "string",
              },
            },
            "type": "object",
          },
          "name": "list",
          "title": "List Ariakit examples and UI components",
        },
        {
          "annotations": {
            "openWorldHint": true,
            "readOnlyHint": true,
          },
          "description": "Read one Ariakit example or UI component for React. The part "docs" explains when to use it, its components and props, and its accessibility. The part "source" is the code. To put the components into the project, call add, which also brings their styles and helpers.",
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
                "description": "The absolute path of the folder with the ariakit.json, after the first add. With it, the answer has the Ariakit version and the imports of the project.",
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
          "title": "Read an Ariakit example or UI component",
        },
        {
          "annotations": {
            "openWorldHint": true,
            "readOnlyHint": true,
          },
          "description": "Read a guide of Ariakit for a project with Ariakit components, and only for such a project. Call it with the topic "design" once, before you design, build, or change a screen where people work, such as an app, a dashboard, a form, settings, or a table. It has rules for what comes first, groups, actions, states, words, and accessibility. It says nothing about colors or fonts, because the components have their own look.",
          "inputSchema": {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "properties": {
              "topic": {
                "description": "The name of the guide, such as "design".",
                "maxLength": 1000,
                "type": "string",
              },
            },
            "required": [
              "topic",
            ],
            "type": "object",
          },
          "name": "guide",
          "title": "Read an Ariakit guide",
        },
        {
          "annotations": {
            "destructiveHint": false,
            "idempotentHint": true,
            "openWorldHint": true,
            "readOnlyHint": false,
          },
          "description": "Add Ariakit UI components to a React project. It creates the component files with everything that they need, and one import in the stylesheet. The first add in a project needs "folders", "css", and "useClient", and ariakit.json keeps them. For the name of an example, it adds the components that the example uses, and not the example. It never replaces a file. It runs the formatter and the linter that the project has installed. It does not install npm packages: the answer has their names and versions.",
          "inputSchema": {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "properties": {
              "css": {
                "description": "Needed for the first add, which keeps it in ariakit.json: the stylesheet of the app with Tailwind CSS, as a path from the project folder, such as "src/index.css". It gets one import.",
                "type": "string",
              },
              "folders": {
                "additionalProperties": false,
                "description": "Needed for the first add, which keeps it in ariakit.json: the folder for the component files, as a path from the project folder, such as { "components": "src/components/ui" }. With "styles" and "utils", the other files get their own folders.",
                "properties": {
                  "components": {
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
              "imports": {
                "additionalProperties": false,
                "description": "Optional, for the first add, which keeps it in ariakit.json: how the component files import each other, such as { "components": "@/components/ui" } for @/components/ui/button. Without it, they use relative paths. "utils" is for a utils folder outside of the components folder.",
                "properties": {
                  "components": {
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
                "description": "The absolute path of the folder with the package.json of the app.",
                "maxLength": 1000,
                "type": "string",
              },
              "useClient": {
                "description": "Needed for the first add, which keeps it in ariakit.json: true when an app with React Server Components uses the files, such as Next.js, also when the files are in a shared package, and false for any other app. The files that need it then start with "use client".",
                "type": "boolean",
              },
            },
            "required": [
              "names",
              "project",
            ],
            "type": "object",
          },
          "name": "add",
          "title": "Add Ariakit UI components",
        },
        {
          "annotations": {
            "destructiveHint": true,
            "idempotentHint": true,
            "openWorldHint": true,
            "readOnlyHint": false,
          },
          "description": "Update the Ariakit UI components of a React project to the newest version, and keep the edits of the user. It changes only the Ariakit files: when a name moves to another file, the answer says it, and you change the imports in your other files. It runs the formatter that the project has installed. Call it when the user wants the newest version, or after they said yes to an update, such as for a component that only the newest version has. You do not need the number of a version. Without apply, it changes nothing and returns the plan. Show the plan to the user, and then call it again with apply: true. When the user and Ariakit changed the same lines, it changes nothing, and the user chooses which ones to keep.",
          "inputSchema": {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "properties": {
              "apply": {
                "default": false,
                "description": "true writes the plan. Without it, nothing changes.",
                "type": "boolean",
              },
              "mine": {
                "description": "The files with a conflict in which the user wants to keep their own lines. Only after the user chose it.",
                "items": {
                  "type": "string",
                },
                "type": "array",
              },
              "new": {
                "description": "The files with a conflict in which the user wants the new lines. It deletes the lines of the user. Only after the user chose it.",
                "items": {
                  "type": "string",
                },
                "type": "array",
              },
              "project": {
                "description": "The absolute path of the folder with the package.json of the app.",
                "maxLength": 1000,
                "type": "string",
              },
              "version": {
                "description": "The version of the plan that the user saw. "apply" needs it. To get a plan, call update without "apply".",
                "type": "string",
              },
            },
            "required": [
              "project",
            ],
            "type": "object",
          },
          "name": "update",
          "title": "Update Ariakit UI components",
        },
      ],
    }
  `);
});

describe("a site that does not answer", () => {
  test("the call ends before the editor gives up", async () => {
    await using site = await startSignedInServer({ plus: true });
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
  const project = "/projects/shop";
  const signal = expect.any(AbortSignal);

  /** Stand-ins, with a record of each call. There is no folder. */
  const getSpies = () => ({
    readProject: () => ({ ok: true, value: getTestProject(project) }) as const,
    planAdd: vi.fn(functions.planAdd),
    planUpdate: vi.fn(functions.planUpdate),
    changeProject: vi.fn(functions.changeProject),
  });

  test("add passes its inputs, and never installs", async () => {
    const params = getSpies();
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const input = {
      project,
      css: "src/index.css",
      folders: { components: "src/ui", utils: "src/lib" },
      useClient: true,
      imports: { components: "@/ui", utils: "~/lib" },
    };
    const { text, isError } = await client.callTool("add", {
      names: ["ui/Button", "https://next.ariakit.com/react/recipes/dialog/"],
      ...input,
    });
    expect(isError).toBe(false);
    expect(text).toContain(`Added ui/button to ${project}`);
    expect(params.planAdd).toHaveBeenCalledExactlyOnceWith({
      client: "mcp",
      names: ["ui/button", "dialog"],
      ...input,
      signal,
    });
    const [change] = params.changeProject.mock.lastCall ?? [];
    expect(change).toMatchObject({ project, signal });
    expect(change).not.toHaveProperty("install");
  });

  test("add takes one name as a text", async () => {
    const params = getSpies();
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const input = { names: "ui/button", project, ...firstInput };
    await client.callTool("add", input);
    expect(params.planAdd).toHaveBeenCalledExactlyOnceWith({
      client: "mcp",
      ...input,
      names: ["ui/button"],
      signal,
    });
  });

  test.for([
    {
      tool: "add",
      input: {
        names: "ui/button",
        css: "src/app.css",
        folders: { components: "src/ui", utils: "src/lib\u001b" },
        useClient: true,
        imports: { components: "@/ui", utils: "@/lib" },
      },
      command:
        "add ui/button --cwd /projects/shop --css src/app.css --folder components=src/ui --folder utils=src/lib --import components=@/ui --import utils=@/lib --use-client",
    },
    {
      tool: "update",
      input: { mine: ["src/a.tsx"], new: ["src/b.tsx", "src/c.tsx"] },
      command:
        "update --cwd /projects/shop --mine src/a.tsx --new src/b.tsx --new src/c.tsx --dry-run\nThe same command without --dry-run writes the update. It also changes imports in the other files, and installs the packages.",
    },
    // The terminal does not know which lines an answer had.
    ...[
      { choices: { new: ["src/b.tsx"] }, end: " --new src/b.tsx --dry-run" },
      { choices: { mine: ["src/b.tsx"] }, end: " --mine src/b.tsx" },
    ].map(({ choices, end }) => ({
      tool: "update",
      input: { ...choices, version: "2026-12-15", apply: true },
      command: `update --cwd /projects/shop${end}\n${
        choices.new
          ? "The same command without --dry-run writes the update."
          : "This command takes the newest version of Ariakit."
      } It also changes imports in the other files, and installs the packages.`,
    })),
  ])(
    "after its time, $tool names the same command",
    async ({ tool, input, command }) => {
      const waitForStop = ({ signal }: { signal?: AbortSignal }) => {
        const { promise, reject } = Promise.withResolvers<never>();
        signal?.addEventListener("abort", () => reject(signal.reason));
        return promise;
      };
      const params = {
        ...getSpies(),
        changeProject: waitForStop,
        planUpdate: waitForStop,
        callTimeout: 100,
      };
      await using client = await openClient({ standard: "2026-07-28" }, params);
      const { text } = await client.callTool(tool, { project, ...input });
      // A path with a control character has quotes, and Windows has other ones.
      const plainText = text.replaceAll(/["']/g, "");
      expect(plainText.endsWith(`: npx ariakit@latest ${command}`)).toBe(true);
    },
  );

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
    const input = { names: "ui/button", project, ...firstInput };
    const { text, isError } = await client.callTool("add", input);
    expect(isError).toBe(true);
    expect(getByteLength(text)).toBeGreaterThan(MAX_ANSWER_BYTES);
    expect(text.startsWith(`${message}\nIf files could not be`)).toBe(true);
  });

  test("a plan cannot control a terminal", async () => {
    const message = "Use Frame.\u001b[2J\u009b";
    const notes = [{ code: "GONE" as const, message }];
    const plan = async () =>
      ({ ok: true, value: getTestPlan({ notes }) }) as const;
    const changeProject = plan;
    const params = { ...getSpies(), changeProject, planUpdate: plan };
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const add = await client.callTool("add", {
      names: "ui/button",
      project,
      ...firstInput,
    });
    const update = await client.callTool("update", { project });
    for (const { text } of [add, update]) {
      expect(text).toContain("\nUse Frame.[2J\n");
    }
  });

  test("update writes only with apply", async () => {
    const params = getSpies();
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const choices = { mine: ["src/components/ui/ui.css"], new: [] };
    const plan = await client.callTool("update", { project, ...choices });
    expect(plan.isError).toBe(false);
    expect(plan.text).toContain("Nothing changed yet.");
    expect(params.changeProject).not.toHaveBeenCalled();

    const input = { project, ...choices, version: "2026-12-15" };
    const done = await client.callTool("update", { ...input, apply: true });
    expect(done.isError).toBe(false);
    expect(done.text).toContain(`Updated ${project}`);
    expect(params.changeProject).toHaveBeenCalledOnce();
    const isShown = expect.any(Function);
    expect(params.planUpdate.mock.calls).toEqual([
      [{ client: "mcp", project, ...choices, isShown, signal }],
      [{ client: "mcp", ...input, isShown, signal }],
    ]);
  });

  test("an older version can hide that there is a newer one", async () => {
    const params = getSpies();
    params.planUpdate.mockResolvedValue({
      ok: true,
      value: getTestPlan({ project, write: [], latest: "2027-01-14" }),
    });
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const hint = 'For the newest version, call update without "version".';
    const input = { project, version: "2026-12-15" };
    const { text } = await client.callTool("update", input);
    expect(text).toContain(`Nothing to update. ${project} has Ariakit`);
    expect(text).toContain(hint);
    // The same call again after an update is no reason to look for a newer one.
    params.planUpdate.mockResolvedValue({
      ok: true,
      value: getTestPlan({ project, write: [] }),
    });
    const newest = await client.callTool("update", input);
    expect(newest.text).toContain(`Nothing to update. ${project} has Ariakit`);
    expect(newest.text).not.toContain(hint);
  });

  test("a wrong input has a text of ours, and nothing runs", async () => {
    const params = getSpies();
    await using client = await openClient({ standard: "2026-07-28" }, params);
    const add = await client.callTool("add", {
      names: [],
      project: "shop",
      css: "../index.css",
      folders: { lib: "src/lib" },
      useClient: "yes",
      imports: { components: "../ui" },
    });
    expect(add.isError).toBe(true);
    expect(add.text).toMatchInlineSnapshot(`
      "The input "names" is wrong. Names from list, such as ["ui/button", "ui/dialog"].
      The input "project" is wrong. The absolute path of the folder with the package.json of the app.
      The input "css" is wrong. Needed for the first add, which keeps it in ariakit.json: the stylesheet of the app with Tailwind CSS, as a path from the project folder, such as "src/index.css". It gets one import.
      The input "folders" is wrong. Needed for the first add, which keeps it in ariakit.json: the folder for the component files, as a path from the project folder, such as { "components": "src/components/ui" }. With "styles" and "utils", the other files get their own folders.
      The input "useClient" is wrong. Needed for the first add, which keeps it in ariakit.json: true when an app with React Server Components uses the files, such as Next.js, also when the files are in a shared package, and false for any other app. The files that need it then start with "use client".
      The input "imports" is wrong. Optional, for the first add, which keeps it in ariakit.json: how the component files import each other, such as { "components": "@/components/ui" } for @/components/ui/button. Without it, they use relative paths. "utils" is for a utils folder outside of the components folder."
    `);
    // The answer repeats it, and an answer has a limit.
    const list = await client.callTool("list", { group: "a".repeat(1001) });
    expect(list.text).toMatch(/^The input "group" is wrong\. /);
    const update = await client.callTool("update", { apply: "yes" });
    expect(update.isError).toBe(true);
    expect(update.text).toMatchInlineSnapshot(`
      "The input "project" is missing. The absolute path of the folder with the package.json of the app.
      The input "apply" is wrong. true writes the plan. Without it, nothing changes."
    `);
    // The site takes an empty version as the newest one.
    for (const version of [undefined, null, "", " "]) {
      const input = { project, apply: true, version };
      const { text, isError } = await client.callTool("update", input);
      expect(isError).toBe(true);
      expect(text).toBe(
        'The input "version" is missing. The version of the plan that the user saw. "apply" needs it. To get a plan, call update without "apply".',
      );
    }
    expect(params.planAdd).not.toHaveBeenCalled();
    expect(params.planUpdate).not.toHaveBeenCalled();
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

  test("a conflict changes nothing until the user chose", async () => {
    using folder = createProject();
    const before = readAll(folder);
    const project = folder.path;
    const path = "src/index.css";
    const otherPath = "src/other.css";
    const conflicts = [path, otherPath].map((path): Conflict => {
      const parts = [{ line: 1, mine: "a {}\n", new: "b {}\n" }];
      return { path, kind: "lines", parts };
    });
    const planUpdate: PlanUpdate = async (options) => {
      const result = getResult(project);
      const chosen = [...(options.mine ?? []), ...(options.new ?? [])];
      const left = conflicts.filter(({ path }) => !chosen.includes(path));
      if (!result.ok || !left.length) return result;
      const message = "The edits do not fit the new version.";
      const data = { ...result.value, conflicts: left };
      const notice = TEST_NOTICE;
      return { ok: false, code: "CONFLICT", message, data, notice };
    };
    await using client = await openClient(
      { standard: "2026-07-28" },
      { changeProject, planUpdate },
    );
    // An agent copies the call of the text.
    const getNextInput = (text: string) =>
      JSON.parse(text.match(/update\((\{.*\})\)/)?.[1] ?? "");
    const version = "2026-12-15";
    const first = await client.callTool("update", { project });
    expect(first.isError).toBe(true);
    const next = getNextInput(first.text);
    expect(next).toEqual({ project, version });
    // Without a choice, no call gets past the conflict.
    for (const input of [next, { ...next, apply: true }]) {
      expect(await client.callTool("update", input)).toEqual(first);
    }
    // A choice for one file stays, and the answer asks for the other one.
    const input = { ...next, mine: [otherPath] };
    const second = await client.callTool("update", input);
    expect(second.isError).toBe(true);
    expect(getNextInput(second.text)).toEqual(input);
    expect(second.text.endsWith(`\n\n${TEST_NOTICE}`)).toBe(true);
    const plan = await client.callTool("update", { ...input, new: [path] });
    expect(plan.isError).toBe(false);
    expect(plan.text).toContain(
      `Files that lose lines of the user, because of "new":\n${path}\n`,
    );
    expect(readAll(folder)).toEqual(before);
    const last = getNextInput(plan.text);
    expect(last).toEqual({ ...input, new: [path], apply: true });
    await client.callTool("update", last);
    expect(readAll(folder)).toEqual({ ...before, [path]: "b {}\n" });
  });

  test("an update deletes only lines of the user that an answer had", async () => {
    using folder = createProject();
    const project = folder.path;
    const path = "src/index.css";
    const version = "2026-12-15";
    const planUpdate: PlanUpdate = async (options) => {
      const before = folder.read(path);
      const part = { line: 1, mine: before, new: "b {}\n" };
      const conflict: Conflict = { path, kind: "lines", parts: [part] };
      const write = [{ path, text: "b {}\n", before }];
      const plan = getTestPlan({ project, write });
      if (options.new?.length && options.isShown?.(conflict)) {
        return { ok: true, value: plan };
      }
      const message = "The edits in 1 file do not fit the new version.";
      const data = { ...plan, conflicts: [conflict] };
      return { ok: false, code: "CONFLICT", message, data };
    };
    await using client = await openClient(
      { standard: "2026-07-28" },
      { changeProject, planUpdate },
    );
    const input = { project, version, new: [path] };
    const apply = { ...input, apply: true };

    // The choice comes before the lines, such as after a restart.
    const early = await client.callTool("update", apply);
    expect(early.isError).toBe(true);
    expect(early.text).toContain("mine:\n  a {}\n");
    expect(early.text).toContain(`This call has "new" for ${path}, but`);
    // The next call needs the choice again.
    expect(early.text).toContain(
      `changes nothing: update({ "project": ${JSON.stringify(project)}, "version": "${version}" })`,
    );
    const plan = await client.callTool("update", input);
    expect(plan.isError).toBe(false);

    // The user edits the file after the plan.
    folder.write(path, "a {}\nc {}\n");
    const changed = await client.callTool("update", apply);
    expect(changed.isError).toBe(true);
    expect(changed.text).toContain("mine:\n  a {}\n  c {}\n");
    expect(folder.read(path)).toBe("a {}\nc {}\n");
    const done = await client.callTool("update", apply);
    expect(done.isError).toBe(false);
    expect(folder.read(path)).toBe("b {}\n");
  });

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
        planUpdate: plan,
        callTimeout: 200,
        onCall: (call) => calls.push(call),
      },
    );
    const input = { names: ["ui/button", "dialog"], project, ...firstInput };
    const add = await client.callTool("add", input);
    expect(add.isError).toBe(true);
    expect(getText(add)).toMatchInlineSnapshot(`
      "There was no result in time. This tool changed nothing.
      Call this tool again. If it fails again, ask the user to run this in the terminal, where it can take longer: npx ariakit@latest add ui/button dialog --cwd <project> --css src/index.css --folder components=src/ui --no-use-client"
    `);
    // The server waits for it before it ends.
    expect(isPlanDone).toBe(false);
    await Promise.allSettled(calls);
    expect(isPlanDone).toBe(true);

    isPlanDone = false;
    const mine = ["src/index.css"];
    const update = await client.callTool("update", {
      project,
      mine,
      version: "2026-12-15",
      apply: true,
    });
    expect(update.isError).toBe(true);
    expect(getText(update)).toMatchInlineSnapshot(`
      "There was no result in time. This tool changed nothing.
      Call this tool again. If it fails again, ask the user to run this in the terminal, where it can take longer: npx ariakit@latest update --cwd <project> --mine src/index.css
      This command takes the newest version of Ariakit. It also changes imports in the other files, and installs the packages."
    `);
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
    const input = { names: "ui/button", project, ...firstInput };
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
      const input = { names: "ui/button", project, ...firstInput };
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
  expect(text.replace(home.path, "/projects/.config")).toMatchInlineSnapshot(`
    "Cannot read or write /projects/.config/ariakit (EEXIST).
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
  site.server.plus = true;
  site.server.signIn = "allowed";
  expect(await continueSignIn("cli")).toMatchObject({ ok: true });
  expect(await client.callTool("list")).toMatchObject({ isError: false });
});

test("each tool needs Plus even for a free component", async () => {
  await using site = await startSignedInServer();
  await using client = await openClient(
    { standard: "2026-07-28" },
    { planAdd, planUpdate, changeProject },
  );
  using folder = createProject("next");
  folder.write("ariakit.json", formatConfig(projectConfig));
  folder.write("app/globals.css", '@import "tailwindcss";\n');
  const before = readAll(folder);
  const project = folder.path;
  const name = "ui/button";
  const tools = {
    list: {},
    read: { name },
    add: { names: [name], project },
    update: { project },
  };
  for (const [tool, input] of Object.entries(tools)) {
    const { text, isError } = await client.callTool(tool, input);
    expect(isError, tool).toBe(true);
    expect(text, tool).toContain("The MCP server needs Ariakit Plus.");
    expect(text, tool).toContain(`${site.server.url}/plus`);
    expect(text, tool).toContain("npx ariakit@latest list");
  }
  expect(readAll(folder)).toEqual(before);
});

test("a project gets its version and its imports", async () => {
  await using _site = await startSignedInServer({ plus: true });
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

test("the first answer for an older project suggests an update", async () => {
  await using _site = await startSignedInServer({ plus: true });
  const value = getTestPlan({ from: "2026-12-01", to: "2026-12-01" });
  const changeProject = async () => ({ ok: true, value }) as const;
  const params = { changeProject };
  await using client = await openClient({ standard: "2026-07-28" }, params);
  using folder = createProject("next");
  using other = createProject("next");
  using third = createProject("next");
  using newest = createProject("next");
  const suggestion = "Ariakit has a newer version than this project.";
  const hasSuggestion = async (
    tool: string,
    input: Record<string, unknown>,
  ) => {
    const { text } = await client.callTool(tool, input);
    return text.includes(suggestion);
  };
  folder.write("ariakit.json", formatConfig(projectConfig));
  other.write("ariakit.json", formatConfig(projectConfig));
  third.write("ariakit.json", formatConfig(projectConfig));
  expect(await hasSuggestion("list", {})).toBe(false);
  expect(await hasSuggestion("list", { project: newest.path })).toBe(false);
  expect(await hasSuggestion("list", { project: folder.path })).toBe(true);
  expect(await hasSuggestion("list", { project: folder.path })).toBe(false);
  const dialog = { name: "dialog" };
  const input = { ...dialog, project: folder.path };
  expect(await hasSuggestion("read", input)).toBe(false);
  const otherInput = { ...dialog, project: other.path };
  expect(await hasSuggestion("read", otherInput)).toBe(true);
  expect(await hasSuggestion("read", otherInput)).toBe(false);
  const names = ["ui/button"];
  const thirdInput = { names, project: third.path };
  expect(await hasSuggestion("add", thirdInput)).toBe(true);
  expect(await hasSuggestion("add", thirdInput)).toBe(false);
});

test("nobody suggests an update again after the agent had to ask", async () => {
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient(
    { standard: "2026-07-28" },
    { planAdd, planUpdate, changeProject },
  );
  // Only the newest version has this one.
  const add = { tool: "add", input: { names: "ui/button-group" } };
  const update = { tool: "update", input: {} };
  for (const { tool, input } of [add, update]) {
    using folder = createProject("next");
    folder.write("ariakit.json", formatConfig(projectConfig));
    folder.write("app/globals.css", '@import "tailwindcss";\n');
    const project = folder.path;
    const { text } = await client.callTool(tool, { ...input, project });
    expect(text).toMatch(/Ask the user if you can|Show this plan to the user/);
    const list = await client.callTool("list", { project });
    expect(list.isError).toBe(false);
    expect(list.text).not.toContain("Ariakit has a newer version");
  }
});

test("the docs never fail because of a project", async () => {
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient({ standard: "2026-07-28" });
  using folder = createFolder();
  folder.write("root/package.json", '{ "workspaces": ["apps/*"] }');
  folder.write("broken/package.json", "{");
  folder.write("next/package.json", '{ "dependencies": { "next": "16" } }');
  folder.write("next/src/app/components/button.tsx", "");
  const input = { name: "code-block", part: "source" };
  // The same as without a project, so nothing is a guess.
  const { text: code } = await client.callTool("read", input);
  expect(code).toContain("// src/components/code-block-example/index.tsx\n");
  for (const name of ["root", "broken", "next", "no-folder"]) {
    const project = join(folder.path, name);
    const list = await client.callTool("list", { project });
    const read = await client.callTool("read", { ...input, project });
    expect([list.isError, read.isError]).toEqual([false, false]);
    expect(read.text).toContain(
      "Ariakit 2026-12-15, the newest version, because this project has no ariakit.json",
    );
    const getCode = (text: string) => text.slice(text.indexOf("\n\n//"));
    const [body] = getCode(read.text).split("\nThis example is only to read");
    expect(getCode(code).startsWith(`${body}\n`)).toBe(true);
  }
});

test("the first add needs the facts that only the agent knows", async () => {
  await using site = await startSignInServer();
  await using client = await openClient(
    { standard: "2026-07-28" },
    { planAdd, changeProject },
  );
  using folder = createProject("vite");
  const before = readAll(folder);
  const project = folder.path;
  const { css, folders, useClient } = firstInput;
  const inputs = [
    {},
    { css },
    { folders },
    { css, folders },
    { css, useClient },
    { folders, useClient },
    { css, folders: { styles: "src/ui" }, useClient },
  ];
  for (const input of inputs) {
    const call = { names: "ui/button", project, ...input };
    const { text, isError } = await client.callTool("add", call);
    expect(isError).toBe(true);
    expect(text).toMatchInlineSnapshot(`
      "The first add in a project needs three more inputs:
      "folders": the folder for the component files, as a path from the project folder, such as { "components": "src/components/ui" }
      "css": the stylesheet of the app with Tailwind CSS, as a path from the project folder, such as "src/index.css"
      "useClient": true for an app with React Server Components, such as Next.js, and false for any other
      "imports" is optional, such as { "components": "@/components/ui" }. Without it, the component files import each other by relative paths.
      This tool changed nothing. Call it again with these inputs. ariakit.json keeps them, so later calls need only "names" and "project"."
    `);
  }
  // It needs no sign-in to say so.
  expect(site.getRequests()).toEqual([]);
  expect(readAll(folder)).toEqual(before);

  site.server.plus = true;
  site.writeLogin({ token: site.server.addLogin() });
  const first = { names: "ui/button", project, ...firstInput };
  expect(await client.callTool("add", first)).toMatchObject({ isError: false });
  // Now `ariakit.json` has them.
  const second = await client.callTool("add", { names: "dialog", project });
  expect(second.isError).toBe(false);
  expect(second.text).toContain("\nsrc/ui/dialog.tsx\n");
});

test.each([
  ["lib/design/ariakit", "lib/design"],
  ["ui", "ui"],
])(
  "with components in %s, nothing is a guess",
  async (components, examples) => {
    await using _site = await startSignedInServer({ plus: true });
    await using client = await openClient(
      { standard: "2026-07-28" },
      { planAdd, changeProject },
    );
    using folder = createProject("vite");
    // The search of the command finds this one.
    folder.write("src/components/nav.tsx", "");
    await client.callTool("add", {
      names: "ui/button",
      project: folder.path,
      css: "src/index.css",
      folders: { components },
      useClient: false,
    });
    const { folders } = JSON.parse(folder.read("ariakit.json"));
    expect(folders).toEqual({
      examples,
      components,
      styles: components,
      utils: `${components}/utils`,
    });
  },
);

test("add writes also into a project that the command refuses", async () => {
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient(
    { standard: "2026-07-28" },
    { planAdd, changeProject },
  );
  using folder = createFolder();
  // The root of a monorepo, without React and Tailwind CSS.
  folder.write("package.json", '{ "workspaces": ["apps/*"] }');
  folder.write("src/index.css", '@import "@acme/ui/globals.css";\n');
  installPackage(folder, "react", "17.0.2");
  installPackage(folder, "tailwindcss", "3.4.17");
  const project = folder.path;
  const { text, isError } = await client.callTool("add", {
    names: "ui/button",
    project,
    ...firstInput,
  });
  expect(isError).toBe(false);
  expect(text).toMatch(
    /^The files need these npm packages: react@>=19, tailwindcss@>=4/m,
  );
  expect(folder.read("src/index.css")).toBe(
    '@import "@acme/ui/globals.css";\n@import "./ui/index.css";\n',
  );
});

test("a file in the way stays, and the text says what the agent can do", async () => {
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient(
    { standard: "2026-07-28" },
    { planAdd, changeProject },
  );
  using folder = createProject("vite");
  folder.write("src/ui/button.tsx", "// Mine.\n");
  const project = folder.path;
  const first = { names: "ui/button", project, ...firstInput };
  const firstAnswer = await client.callTool("add", first);
  expect(firstAnswer.isError).toBe(true);
  expect(firstAnswer.text).toContain(
    `These files are in the way of ours: src/ui/button.tsx.
This tool changed nothing.
This tool never replaces a file. On the first add, "folders" can name another folder.`,
  );
  await client.callTool("add", { ...first, names: "ui/separator" });
  const before = readAll(folder);
  const second = { names: "ui/button", project };
  const secondAnswer = await client.callTool("add", second);
  expect(secondAnswer.text).toContain(
    `These files are in the way of ours: src/ui/button.tsx.
This tool changed nothing.
This tool never replaces a file. Move or rename these files, or keep them and leave out this name.`,
  );
  expect(readAll(folder)).toEqual(before);
});

test("a prefix of Tailwind CSS is an error, and nothing changes", async () => {
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient(
    { standard: "2026-07-28" },
    { planAdd, changeProject },
  );
  using folder = createProject("vite");
  folder.write(firstInput.css, '@import "tailwindcss" prefix(tw);\n');
  const before = readAll(folder);
  const input = { names: "ui/button", project: folder.path, ...firstInput };
  const { text, isError } = await client.callTool("add", input);
  expect(isError).toBe(true);
  expect(text).toContain("a prefix, and our files have none.");
  expect(readAll(folder)).toEqual(before);
});

test("the stylesheet of an agent must be a CSS file", async () => {
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient(
    { standard: "2026-07-28" },
    { planAdd, changeProject },
  );
  using folder = createProject("vite");
  const before = readAll(folder);
  for (const css of ["package.json", "src/main.tsx", "src/index.css/../a.ts"]) {
    const { text, isError } = await client.callTool("add", {
      names: "ui/button",
      project: folder.path,
      ...firstInput,
      css,
    });
    expect(isError).toBe(true);
    expect(text).toMatch(/^The input "css" is wrong\. /);
  }
  expect(readAll(folder)).toEqual(before);
});

test("on the first add, no text sends the agent to ariakit.json", async () => {
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient(
    { standard: "2026-07-28" },
    { planAdd, changeProject },
  );
  using folder = createProject("vite");
  using other = createFolder();
  symlinkSync(other.path, join(folder.path, "src/link"), "junction");
  const input = {
    names: "ui/button",
    project: folder.path,
    ...firstInput,
    folders: { components: "src/link/ui" },
  };
  const { text, isError } = await client.callTool("add", input);
  expect(isError).toBe(true);
  expect(text).toContain("leads out of the project.");
  expect(text).toContain(
    'Call add again with other "folders" or another "css".',
  );
  expect(text).not.toContain("ariakit.json");
  expect(readAll(other)).toEqual({});
  folder.write("ariakit.json", "{");
  const broken = await client.callTool("add", input);
  expect(broken.text).toContain("ariakit.json is broken.");
  expect(broken.text).toContain("Look at the ariakit.json of the project.");
});

test("another add can be the first one while a call waits", async () => {
  await using _site = await startSignedInServer({ plus: true });
  using folder = createProject("next");
  const params: Partial<ServerParams> = {
    changeProject,
    planAdd(options) {
      folder.write("ariakit.json", formatConfig(projectConfig));
      return planAdd(options);
    },
  };
  await using client = await openClient({ standard: "2026-07-28" }, params);
  const { text } = await client.callTool("add", {
    names: "ui/button",
    project: folder.path,
    ...firstInput,
  });
  expect(text).toContain("ariakit.json already has ");
  expect(text).toContain('call add with only "names" and "project".');
  expect(text).not.toContain('other "folders"');
});

test("ariakit.json can break while a call waits for the server", async () => {
  await using site = await startSignedInServer({ plus: true });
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
  await using _site = await startSignedInServer({ plus: true });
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

test("add needs a package.json, and says so without a sign-in", async () => {
  await using site = await startSignInServer();
  await using client = await openClient({ standard: "2026-07-28" });
  using folder = createProject("vite");
  const project = join(folder.path, "src");
  const { text, isError } = await client.callTool("add", {
    names: "ui/button",
    project,
    ...firstInput,
  });
  expect(isError).toBe(true);
  expect(text.replaceAll(folder.path, "/projects/shop")).toMatchInlineSnapshot(`
    "There is no package.json in /projects/shop/src.
    This tool changed nothing.
    Pass the absolute path of the folder with the package.json of the app as "project"."
  `);
  expect(site.getRequests()).toEqual([]);
});

test("a call with a login makes one request", async () => {
  await using site = await startSignedInServer({ plus: true });
  await using client = await openClient({ standard: "2026-07-28" });
  await client.callTool("list");
  await client.callTool("read", { name: "dialog" });
  expect(site.getRequests()).toEqual([
    "GET /api/cli/v1/list?",
    "GET /api/cli/v1/docs?name=dialog",
  ]);
});

test("read takes links, capital letters, and old names", async () => {
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient({
    standard: "2026-07-28",
  });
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
  await using _site = await startSignedInServer({ plus: true });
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
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient({ standard: "2026-07-28" });
  const list = await client.callTool("list", { group: null, project: null });
  expect(list.isError).toBe(false);
  const input = { name: "dialog", part: null, page: null, project: null };
  const { text } = await client.callTool("read", input);
  expect(text).toContain('The docs of the example "dialog".');
  const { text: error } = await client.callTool("read", { name: null });
  expect(error).toContain('The input "name" is missing.');
});

test("null and empty texts inside of an input are the same", async () => {
  const project = "/projects/shop";
  const params = {
    readProject: () => ({ ok: true, value: getTestProject(project) }) as const,
    planAdd: vi.fn(functions.planAdd),
  };
  await using client = await openClient({ standard: "2026-07-28" }, params);
  await client.callTool("add", {
    ...firstInput,
    names: ["", "ui/button", null],
    project,
    folders: { components: "src/ui", styles: "", utils: null },
    imports: { components: "@/ui", utils: " " },
  });
  expect(params.planAdd).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      names: ["ui/button"],
      folders: { components: "src/ui" },
      imports: { components: "@/ui" },
    }),
  );
});

test("each name has docs and a source that fit the limit", async () => {
  await using _site = await startSignedInServer({ plus: true });
  await using client = await openClient({
    standard: "2026-07-28",
  });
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
