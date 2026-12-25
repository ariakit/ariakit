import { describe, expect, test } from "vitest";
import type { Failure } from "../api.ts";
import type {
  DocsAnswer,
  ErrorData,
  ListAnswer,
  Name,
  ProjectConfig,
} from "../protocol.ts";
import { BETA_NOTICE, CLIENT_HEADER } from "../protocol.ts";
import { startServer } from "../test-utils/server.ts";
import { getCall } from "./answer.ts";
import { getErrorText } from "./error-texts.ts";
import { getByteLength, MAX_ANSWER_BYTES } from "./pages.ts";
import { getTestProject } from "./test-plan.ts";
import type { GetReadTextParams } from "./texts.ts";
import {
  getListText,
  getReadText,
  getTerminalText,
  INSTRUCTIONS,
} from "./texts.ts";

const siteUrl = "https://next.ariakit.com";

/** The answers of the stand-in of the site for a signed-in agent. */
async function ask(path: string) {
  await using server = await startServer();
  const authorization = `Bearer ${server.addLogin()}`;
  const response = await fetch(`${server.url}/api/cli/v1/${path}`, {
    headers: { authorization, [CLIENT_HEADER]: "mcp" },
  });
  return response.json();
}

function getList(search = ""): Promise<ListAnswer> {
  return ask(`list${search}`);
}

/** One name of each kind, so that a new fixture changes no text. */
async function getShortList(): Promise<ListAnswer> {
  const answer = await getList();
  const names = ["dialog", "dialog/wizard", "tabs/nextjs", "ui/button"];
  const items = answer.items.filter(({ name }) => names.includes(name));
  return { ...answer, items };
}

function getDocs(name: Name): Promise<DocsAnswer> {
  return ask(`docs?name=${name}`);
}

const config: ProjectConfig = {
  format: 1,
  version: "2026-12-15",
  css: "app/globals.css",
  earlier: [],
  folders: {
    examples: "components",
    components: "components/ui",
    styles: "components/ui",
    utils: "components/ui/utils",
  },
  endings: "remove",
  useClient: false,
  files: [],
};

const newProject = getTestProject("/Users/ada/shop");

type ReadOptions = Omit<Partial<GetReadTextParams>, "answer">;

async function read(name: Name, options: ReadOptions = {}) {
  const answer = await getDocs(name);
  return getReadText({ answer, part: "docs", page: 1, siteUrl, ...options });
}

test("an agent reads what the server is for", () => {
  // Codex keeps only so many characters.
  expect(INSTRUCTIONS.length).toBeLessThanOrEqual(512);
  expect(INSTRUCTIONS).toMatchInlineSnapshot(
    `"Ariakit has React components and examples, styled with Tailwind CSS. Use these tools when the user wants a part of a user interface, such as a dialog, tabs, a table, a checkbox, a tooltip, or an app shell. Call list first, then read, then add. Read an example, write your own component from it, and add the components that it uses. The first call can answer with a sign-in link. Show the link to the user, and call the tool again after they allowed it."`,
  );
});

test("a person reads who starts the server", () => {
  expect(getTerminalText(siteUrl)).toMatchInlineSnapshot(
    `"Your editor starts this server. See https://next.ariakit.com/install/"`,
  );
});

describe("list", () => {
  test("all names", async () => {
    const answer = await getShortList();
    const text = getListText({ answer, notice: BETA_NOTICE });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15: 3 examples and 1 component, as "name: title".
      Call list with a group, such as "dialog", to see when to use each one.

      dialog: Dialog
      dialog/wizard: Wizard (needs Ariakit Plus)
      tabs/nextjs: Tabs with the Next.js App Router (only to read)
      ui/button: Button

      The MCP server is free during the beta. From 3.0.0 on, it needs Ariakit Plus."
    `);
  });

  test("one group", async () => {
    const answer = await getList("?group=dialog");
    const text = getListText({ answer, group: "dialog", notice: BETA_NOTICE });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The group "dialog":

      dialog: Dialog
        Use it to ask a person before you delete something.
      dialog/side-sheet: Side sheet
        Use it for filters or settings next to the page.
      dialog/wizard: Wizard (needs Ariakit Plus)
        Use it for a long form with several steps.

      To read one: read({ "name": "dialog" })

      The MCP server is free during the beta. From 3.0.0 on, it needs Ariakit Plus."
    `);
  });

  test("the version of a project that is not the newest one", async () => {
    const answer = await getList("?group=ui&version=2026-12-01");
    const project = { ...newProject, config };
    const text = getListText({ answer, group: "ui", project });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-01, the version of this project (the newest is 2026-12-15). The group "ui":
      The newest version can have more names. They come with an update.

      ui/button: Button
        Use it for an action on the page.
      ui/dialog: Dialog
        Use it for content above the page.
      ui/separator: Separator
        Use it between two sections.

      To read one: read({ "name": "ui/button", "project": "/Users/ada/shop" })"
    `);
  });

  test("a project without a version", async () => {
    const answer = await getShortList();
    const text = getListText({ answer, project: newProject });
    expect(text.split("\n")[0]).toMatchInlineSnapshot(
      `"Ariakit 2026-12-15, the newest version, because this project has no ariakit.json: 3 examples and 1 component, as "name: title"."`,
    );
  });

  test("an example that add does not take", async () => {
    const answer = await getList("?group=tabs");
    const text = getListText({ answer, group: "tabs" });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The group "tabs":

      tabs/nextjs: Tabs with the Next.js App Router (only to read)
        Use it when each tab has an address of its own. This example is a folder of pages, so read it and write your own.

      To read one: read({ "name": "tabs/nextjs" })"
    `);
  });

  test("a list that is too long says where the rest is", async () => {
    const answer = await getList();
    const [item] = answer.items;
    if (!item) throw new Error("The list is empty");
    const items = Array.from({ length: 1500 }, (_, i) => ({
      ...item,
      name: `dialog/example-${i}`,
    }));
    const text = getListText({
      answer: { ...answer, items },
      notice: BETA_NOTICE,
    });
    expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
    expect(getByteLength(text)).toBeGreaterThan(MAX_ANSWER_BYTES - 200);
    expect(text.split("\n").slice(-3).join("\n")).toMatchInlineSnapshot(`
      "The list is longer than one answer. Call list with a group to see the rest: code-block, dialog, navigation, tabs, ui

      The MCP server is free during the beta. From 3.0.0 on, it needs Ariakit Plus."
    `);
  });
});

test("a group that is too long names the call for all names", async () => {
  const answer = await getList("?group=dialog");
  const [item] = answer.items;
  if (!item) throw new Error("The group is empty");
  const items = Array.from({ length: 400 }, () => item);
  const text = getListText({ answer: { ...answer, items }, group: "dialog" });
  expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
  expect(text.split("\n").slice(-3).join("\n")).toMatchInlineSnapshot(`
    "The list is longer than one answer. Call list without a group for all names.

    To read one: read({ "name": "dialog" })"
  `);
});

describe("read", () => {
  test("the docs of an example", async () => {
    const answer = await read("dialog", { notice: BETA_NOTICE });
    expect(answer.isError).toBeUndefined();
    expect(answer.text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The docs of the example "dialog".
      Use it to ask a person before you delete something.
      Page: https://next.ariakit.com/react/recipes/dialog/
      Packages: @ariakit/react@^0.4.45, clava@^0.7.5

      # Dialog

      A dialog that asks before it deletes a project. The description is connected to the dialog.

      This example is for you to read. Write your own component from it. To get the components that it uses: add({ "names": ["ui/button", "ui/dialog"], "project": "<folder of the app>" })
      The code: read({ "name": "dialog", "part": "source" })

      The MCP server is free during the beta. From 3.0.0 on, it needs Ariakit Plus."
    `);
  });

  test("the source of an example, for a project", async () => {
    const answer = await read("dialog", {
      part: "source",
      project: newProject,
    });
    expect(answer.isError).toBeUndefined();
    expect(answer.text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15, the newest version, because this project has no ariakit.json. The source of the example "dialog".
      Use it to ask a person before you delete something.
      Page: https://next.ariakit.com/react/recipes/dialog/
      Packages: @ariakit/react@^0.4.45, clava@^0.7.5

      // src/components/dialog-example.tsx

      import { Button } from "./ui/button";
      import {
        Dialog,
        DialogDisclosure,
        DialogDismiss,
        DialogHeading,
        DialogProvider,
      } from "./ui/dialog";

      export default function Example() {
        return (
          <DialogProvider>
            <DialogDisclosure>Delete project</DialogDisclosure>
            <Dialog description="You cannot undo this.">
              <DialogHeading>Delete the project?</DialogHeading>
              <DialogDismiss>Cancel</DialogDismiss>
              <Button $kind="bevel">Delete</Button>
            </Dialog>
          </DialogProvider>
        );
      }

      This example is for you to read. Write your own component from it. To get the components that it uses: add({ "names": ["ui/button", "ui/dialog"], "project": "/Users/ada/shop" })"
    `);
  });

  test("an example for a project with Next.js", async () => {
    const { text } = await read("code-block", {
      part: "source",
      project: {
        ...newProject,
        dependencies: { next: "^16.0.0" },
        config: { ...config, useClient: true },
      },
    });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The source of the example "code-block".
      Use it to show code with colors that the server prepared.
      Page: https://next.ariakit.com/react/recipes/code-block/
      Packages: @types/hast@^3.0.5, hast-util-to-html@^9.0.7
      Call load() of index.server.ts in a function with "use cache", and pass its result to the example as props.

      // components/code-block-example/index.tsx

      "use client";

      interface ExampleProps {
        html: string;
      }

      export default function Example({ html }: ExampleProps) {
        return <pre dangerouslySetInnerHTML={{ __html: html }} />;
      }

      // components/code-block-example/index.server.ts

      import { highlight } from "../ui/utils/highlight.server";

      /** Prepares the props of the example on the server. */
      export async function load() {
        return { html: highlight('console.log("Hello")') };
      }

      This example is for you to read. Write your own component from it. To get the files that it uses: add({ "names": ["code-block"], "project": "/Users/ada/shop" })"
    `);
  });

  test("the note for Next.js depends on the packages", async () => {
    const note = "use cache";
    const shared = { ...newProject, config: { ...config, useClient: true } };
    expect((await read("code-block", { project: shared })).text).not.toContain(
      note,
    );
    const app = {
      ...newProject,
      dependencies: { next: "^16.0.0" },
      config: { ...config, useClient: false },
    };
    expect((await read("code-block", { project: app })).text).toContain(note);
  });

  test("the docs of a component", async () => {
    const { text } = await read("ui/button");
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The docs of the component "ui/button".
      Use it for an action on the page.
      Page: https://next.ariakit.com/react/components/button/
      Packages: @ariakit/react@^0.4.45, clava@^0.7.5

      # Button

      - \`Button\`: Renders a button. \`$kind\` sets the look of the button.

      To get it: add({ "names": ["ui/button"], "project": "<folder of the app>" })
      The code: read({ "name": "ui/button", "part": "source" })"
    `);
  });

  test("the source of a component", async () => {
    const { text } = await read("ui/button", { part: "source" });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The source of the component "ui/button".
      Use it for an action on the page.
      Page: https://next.ariakit.com/react/components/button/
      Packages: @ariakit/react@^0.4.45, clava@^0.7.5

      // src/components/ui/button.styles.ts

      import { cv } from "clava";

      /** A button with one line of text. */
      export const button = cv({
        class: "ui-button inline-flex items-center gap-2 border font-medium",
        variants: {
          /** Sets the look of the button. */
          $kind: {
            flat: "",
            bevel: "shadow-xs",
          },
        },
        defaultVariants: {
          $kind: "flat",
        },
      });

      // src/components/ui/button.tsx

      import * as ak from "@ariakit/react";
      import type { VariantProps } from "clava";
      import { splitProps } from "clava";
      import { button } from "./button.styles";

      export interface ButtonProps
        extends ak.ButtonProps, VariantProps<typeof button> {}

      /** Renders a button. */
      export function Button(props: ButtonProps) {
        const [variantProps, rest] = splitProps(props, button);
        return <ak.Button {...button.jsx(variantProps)} {...rest} />;
      }

      To get it: add({ "names": ["ui/button"], "project": "<folder of the app>" })"
    `);
  });

  test("an example with a helper that no component brings", async () => {
    const { text } = await read("code-block", { part: "source" });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The source of the example "code-block".
      Use it to show code with colors that the server prepared.
      Page: https://next.ariakit.com/react/recipes/code-block/
      Packages: @types/hast@^3.0.5, hast-util-to-html@^9.0.7
      Call load() of index.server.ts on the server, and pass its result to the example as props.

      // src/components/code-block-example/index.tsx

      interface ExampleProps {
        html: string;
      }

      export default function Example({ html }: ExampleProps) {
        return <pre dangerouslySetInnerHTML={{ __html: html }} />;
      }

      // src/components/code-block-example/index.server.ts

      import { highlight } from "../ui/utils/highlight.server";

      /** Prepares the props of the example on the server. */
      export async function load() {
        return { html: highlight('console.log("Hello")') };
      }

      This example is for you to read. Write your own component from it. To get the files that it uses: add({ "names": ["code-block"], "project": "<folder of the app>" })"
    `);
  });

  test("an example that uses no component", async () => {
    const { text } = await read("navigation");
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The docs of the example "navigation".
      Use it for the main links of an app.
      Page: https://next.ariakit.com/react/recipes/navigation/

      # Navigation

      Links in a column. The current one has \`aria-current\`.

      This example is for you to read. Write your own component from it.
      The code: read({ "name": "navigation", "part": "source" })"
    `);
  });

  test("an example that is a folder of pages", async () => {
    const { text } = await read("tabs/nextjs");
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The docs of the example "tabs/nextjs".
      Use it when each tab has an address of its own.
      Page: https://next.ariakit.com/react/recipes/tabs/
      Packages: @ariakit/react@^0.4.45
      This example is a folder of pages, so read it and write your own.

      # Tabs with the Next.js App Router

      A layout with tabs, and one page for each tab.

      This example is for you to read. Write your own component from it.
      The code: read({ "name": "tabs/nextjs", "part": "source" })"
    `);
  });

  test("an example with a helper that add does not bring", async () => {
    const answer = await getDocs("code-block");
    const item = answer.manifest.items["code-block"];
    if (!item) throw new Error("The item is missing");
    item.readOnly = "Write the files in the build of your app.";
    const { text } = getReadText({ answer, part: "docs", page: 1, siteUrl });
    expect(text.split("\n").at(-2)).toMatchInlineSnapshot(
      `"This example is for you to read. Write your own component from it. The tool add does not bring utils/highlight.server.ts, so write your own."`,
    );
  });

  test("the source of an example that needs Ariakit Plus", async () => {
    const answer = await read("dialog/wizard", { part: "source" });
    expect(answer.isError).toBe(true);
    expect(answer.text).toMatchInlineSnapshot(`
      "The source of "dialog/wizard" needs Ariakit Plus. Its docs are free: read({ "name": "dialog/wizard" })

      This example is for you to read. Write your own component from it. To get the components that it uses: add({ "names": ["ui/button", "ui/dialog"], "project": "<folder of the app>" })"
    `);
  });

  test("a part that is not there", async () => {
    const answer = await read("dialog", { page: 3 });
    expect(answer.isError).toBe(true);
    expect(answer.text).toMatchInlineSnapshot(
      `"There is no part 3 of the docs of "dialog". The last one: read({ "name": "dialog", "part": "docs", "page": 1 })"`,
    );
  });
});

describe("a long text", () => {
  // Lines of different lengths, also with characters of more than one byte.
  const lines = Array.from({ length: 1200 }, (_, i) => "ä b😀".repeat(i % 12));
  const docs = `# Dialog\n${lines.join("\n")}\n`;

  // The longest one that a call can have. In a call, JSON writes each of these
  // characters with six.
  const longPath = `/${"\u0001".repeat(199)}`.repeat(5);

  test.for([
    { name: "a short path", path: newProject.path },
    { name: "the longest path", path: longPath },
  ])(
    "all parts fit the limit, and together they are the text, with $name",
    async ({ path }) => {
      const answer = { ...(await getDocs("dialog")), docs };
      const parts: string[] = [];
      let page: number | undefined = 1;
      while (page) {
        const { text, isError } = getReadText({
          answer,
          part: "docs",
          page,
          project: { ...newProject, path },
          siteUrl,
          notice: BETA_NOTICE,
        });
        expect(isError).toBeUndefined();
        expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
        const [header = "", ...blocks] = text.split("\n\n");
        const next = /\nNext part: read\(.*"page": (\d+)/.exec(text);
        const footer = next
          ? next.index
          : text.indexOf("\nThis example is for you");
        parts.push(text.slice(header.length + 2, footer));
        expect(blocks.at(-1)).toBe(BETA_NOTICE);
        page = next ? Number(next[1]) : undefined;
      }
      expect(parts.length).toBeGreaterThan(2);
      expect(parts.join("")).toBe(docs);
      expect(parts.every((part) => part.endsWith("\n"))).toBe(true);
    },
  );

  test("a part says which one it is, and how to read the next", async () => {
    const answer = { ...(await getDocs("dialog")), docs };
    const params = { answer, part: "docs", siteUrl } as const;
    const { text: first } = getReadText({ ...params, page: 1 });
    expect(first.split("\n")[0]).toMatchInlineSnapshot(
      `"Ariakit 2026-12-15. The docs of the example "dialog", part 1 of 3."`,
    );
    expect(first.split("\n").at(-1)).toMatchInlineSnapshot(
      `"Next part: read({ "name": "dialog", "part": "docs", "page": 2 })"`,
    );
    const tooFar = getReadText({ ...params, page: 9 });
    expect(tooFar).toMatchInlineSnapshot(`
      {
        "isError": true,
        "text": "There is no part 9 of the docs of "dialog". The last one: read({ "name": "dialog", "part": "docs", "page": 3 })",
      }
    `);
  });
});

describe("control characters", () => {
  // The escape character starts a command of a terminal, and U+009B is the same
  // in one character.
  const controls = "\u001b[2J\u009b\r";
  const anyControl = /(?![\n\t])\p{Cc}/u;
  const notice = `A notice.${controls}`;

  test("a list does not have them", async () => {
    const answer = await getShortList();
    const items = answer.items.map((item) => {
      return { ...item, title: `${item.title}${controls}` };
    });
    const text = getListText({ answer: { ...answer, items }, notice });
    expect(text).not.toMatch(anyControl);
    expect(text).toContain("ui/button: Button[2J\n");
    expect(text).toMatch(/A notice\.\[2J$/);
  });

  test("the docs do not have them, and the source is as it is", async () => {
    const answer = await getDocs("ui/button");
    const item = answer.manifest.items["ui/button"];
    if (!item) throw new Error("No ui/button");
    const items = { "ui/button": { ...item, use: `Use it.${controls}` } };
    const file = `// ${controls}\texport {};\r\n`;
    const params = {
      answer: {
        ...answer,
        manifest: { ...answer.manifest, items },
        docs: `# Button${controls}\n\tText\n`,
        source: { "components/button.styles.ts": file },
      },
      page: 1,
      siteUrl,
      notice,
    };
    const docs = getReadText({ ...params, part: "docs" }).text;
    expect(docs).not.toMatch(anyControl);
    expect(docs).toContain("# Button[2J\n\tText\n");
    const source = getReadText({ ...params, part: "source" }).text;
    const [header, footer] = source.split(file);
    expect(header).toContain("Use it.[2J\n");
    expect(footer).toContain("A notice.[2J");
    expect(`${header}${footer}`).not.toMatch(anyControl);
  });

  test("a call has the same project", () => {
    const project = `/shop${controls}`;
    const call = getCall("add", { names: ["ui/button"], project });
    expect(call).toBe(
      String.raw`add({ "names": ["ui/button"], "project": "/shop\u001b[2J\u009b\r" })`,
    );
  });
});

describe("the errors", () => {
  const now = Date.UTC(2026, 11, 24);
  const signIn: ErrorData["SIGN_IN"] = {
    userCode: "BCDFGHJK",
    url: "https://next.ariakit.com/device?user_code=BCDFGHJK",
    expiresAt: now + 30 * 60_000,
  };
  const errors: Array<[string, Failure]> = [
    [
      "SIGN_IN",
      {
        ok: false,
        code: "SIGN_IN",
        message: "Sign in to your Ariakit account.",
        data: signIn,
      },
    ],
    [
      "SIGN_IN, just before the end",
      {
        ok: false,
        code: "SIGN_IN",
        message: "Sign in to your Ariakit account.",
        data: { ...signIn, expiresAt: now + 1 },
      },
    ],
    [
      "UPGRADE",
      {
        ok: false,
        code: "UPGRADE",
        message: "This version of ariakit is too old.",
        data: { command: "npx ariakit@latest" },
      },
    ],
    [
      "LIMIT",
      {
        ok: false,
        code: "LIMIT",
        message: "Your account can make 60 requests in a minute.",
      },
    ],
    [
      "REQUEST",
      {
        ok: false,
        code: "REQUEST",
        message: "The name is too long.",
      },
    ],
    [
      "SERVER",
      {
        ok: false,
        code: "SERVER",
        message: "Something went wrong on our side.",
      },
    ],
    [
      "NETWORK",
      {
        ok: false,
        code: "NETWORK",
        message: "next.ariakit.com does not answer.",
      },
    ],
    [
      "NAME",
      {
        ok: false,
        code: "NAME",
        message: "Unknown name: dialogs",
        data: {
          unknown: ["dialogs"],
          similar: ["dialog", "ui/dialog", "a", "b", "c", "d"],
        },
      },
    ],
    [
      "NAME, with nothing like it",
      {
        ok: false,
        code: "NAME",
        message: "Unknown name: modal",
        data: { unknown: ["modal"], similar: [] },
      },
    ],
    [
      "NEEDS_UPDATE",
      {
        ok: false,
        code: "NEEDS_UPDATE",
        message: "ui/button-group is new in 2026-12-15.",
        data: { names: ["ui/button-group"], since: "2026-12-15" },
      },
    ],
    [
      "VERSION",
      {
        ok: false,
        code: "VERSION",
        message: "The version 2020-01-01 does not exist.",
      },
    ],
    [
      "PROJECT",
      {
        ok: false,
        code: "PROJECT",
        message: "/Users/ada has no package.json.",
        data: {},
      },
    ],
    [
      "PROJECT, in a folder of the app",
      {
        ok: false,
        code: "PROJECT",
        message: "/Users/ada/shop/src has no package.json.",
        data: { nearest: "/Users/ada/shop" },
      },
    ],
    [
      "PROJECT, the root of a monorepo",
      {
        ok: false,
        code: "PROJECT",
        message: "/Users/ada/work is the root of a monorepo.",
        data: { packages: ["apps/shop", "apps/admin"] },
      },
    ],
    [
      "PROJECT, the root of a very large monorepo",
      {
        ok: false,
        code: "PROJECT",
        message: "/Users/ada/work is the root of a monorepo.",
        data: { packages: Array.from({ length: 900 }, (_, i) => `apps/${i}`) },
      },
    ],
    [
      "CONFIG",
      { ok: false, code: "CONFIG", message: "ariakit.json is not valid JSON." },
    ],
    [
      "INSTALL, which only a command has",
      { ok: false, code: "INSTALL", message: "pnpm add did not work." },
    ],
    [
      "WRITE",
      {
        ok: false,
        code: "WRITE",
        message: "Cannot read or write /Users/ada/login.json (EACCES).",
      },
    ],
    [
      "PLUS",
      {
        ok: false,
        code: "PLUS",
        message: "dialog/wizard needs Ariakit Plus.",
        data: {
          url: "https://next.ariakit.com/plus",
          command: "npx ariakit@latest add ui/button ui/dialog",
        },
      },
    ],
  ];

  test("each one says what to do next", () => {
    const texts = errors.map(
      ([title, error]) =>
        `${title}\n${getErrorText({ result: error, tool: "read", now })}\n`,
    );
    expect(texts.join("\n")).toMatchInlineSnapshot(`
      "SIGN_IN
      Sign in to your Ariakit account.
      Show this to the user:
      Open https://next.ariakit.com/device?user_code=BCDFGHJK and check that the page shows the code BCDFGHJK.
      An account is free. The link works for 30 minutes. Call this tool again after the user allowed it, and not before.

      SIGN_IN, just before the end
      Sign in to your Ariakit account.
      Show this to the user:
      Open https://next.ariakit.com/device?user_code=BCDFGHJK and check that the page shows the code BCDFGHJK.
      An account is free. The link works for 1 minute. Call this tool again after the user allowed it, and not before.

      UPGRADE
      This version of ariakit is too old.
      Tell the user to restart the editor, because that starts the newest version. If that does not help, the settings of the editor must run: npx ariakit@latest mcp

      LIMIT
      Your account can make 60 requests in a minute.
      Wait a minute, and then call this tool again.

      REQUEST
      The name is too long.
      Follow this message. Call this tool again only with other inputs.

      SERVER
      Something went wrong on our side.
      Call this tool again in a minute. If it fails again, tell the user.

      NETWORK
      next.ariakit.com does not answer.
      Ariakit needs the network. Call this tool again. If it fails again, tell the user.

      NAME
      Unknown name: dialogs
      Similar names: dialog, ui/dialog, a, b, c
      Call list({}) for all names.

      NAME, with nothing like it
      Unknown name: modal
      Call list({}) for all names.

      NEEDS_UPDATE
      ui/button-group is new in 2026-12-15.
      To read the newest version, call this tool again without "project". Before you add it, ask the user to run this in the terminal, which updates the project: npx ariakit@latest update

      VERSION
      The version 2020-01-01 does not exist.
      With a "project", look at the version in its ariakit.json. Without "project", this tool uses the newest version.

      PROJECT
      /Users/ada has no package.json.
      Pass the absolute path of the folder with the package.json of the app as "project".

      PROJECT, in a folder of the app
      /Users/ada/shop/src has no package.json.
      The nearest package.json is in /Users/ada/shop. Pass that folder as "project" if it is the app.

      PROJECT, the root of a monorepo
      /Users/ada/work is the root of a monorepo.
      Pass the folder of one app as "project". These packages have React: apps/shop, apps/admin

      PROJECT, the root of a very large monorepo
      /Users/ada/work is the root of a monorepo.
      Pass the folder of one app as "project". These packages have React: apps/0, apps/1, apps/2, apps/3, apps/4, apps/5, apps/6, apps/7, apps/8, apps/9, apps/10, apps/11, apps/12, apps/13, apps/14, apps/15, apps/16, apps/17, apps/18, apps/19, and others

      CONFIG
      ariakit.json is not valid JSON.
      Look at the ariakit.json of the project. Without "project", this tool uses the newest version.

      INSTALL, which only a command has
      pnpm add did not work.
      Tell the user.

      WRITE
      Cannot read or write /Users/ada/login.json (EACCES).
      Ask the user to look at this. Then call this tool again.

      PLUS
      dialog/wizard needs Ariakit Plus.
      Ariakit Plus: https://next.ariakit.com/plus
      Without Plus, this works in the terminal, with the same account:
      npx ariakit@latest add ui/button ui/dialog
      "
    `);
  });

  test("an unknown group has similar groups", () => {
    const error: Failure = {
      ok: false,
      code: "NAME",
      message: "Unknown group: dialogs",
      data: { unknown: ["dialogs"], similar: ["dialog"] },
    };
    const project = "/Users/ada/shop";
    expect(getErrorText({ result: error, tool: "list", project, now }))
      .toMatchInlineSnapshot(`
      "Unknown group: dialogs
      Similar groups: dialog
      Call list({ "project": "/Users/ada/shop" }) for all names."
    `);
  });
});
