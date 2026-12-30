import { describe, expect, test } from "vitest";
import { guideExample } from "../api-examples.ts";
import type { Failure } from "../api.ts";
import { composeDocs } from "../compose-docs.ts";
import type {
  DocsAnswer,
  ErrorData,
  ListAnswer,
  Name,
  ProjectConfig,
} from "../protocol.ts";
import { CLIENT_HEADER } from "../protocol.ts";
import { getModel, getVersion, TEST_NOTICE } from "../test-utils/fixtures.ts";
import { startServer } from "../test-utils/server.ts";
import { getCall, getUpdateSuggestion } from "./answer.ts";
import { getErrorText } from "./error-texts.ts";
import { getByteLength, MAX_ANSWER_BYTES } from "./pages.ts";
import { getTestProject } from "./test-plan.ts";
import type { GetReadTextParams } from "./texts.ts";
import {
  getGuideText,
  getListText,
  getReadText,
  getTerminalText,
  INSTRUCTIONS,
} from "./texts.ts";

const siteUrl = "https://next.ariakit.com";

/** The answers of the stand-in of the site for a signed-in agent. */
async function ask(path: string) {
  await using server = await startServer();
  server.plus = true;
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
  folders: {
    examples: "components",
    components: "components/ui",
    styles: "components/ui",
  },
  endings: "remove",
  useClient: false,
  components: [],
};

const newProject = getTestProject("/projects/shop");

type ReadOptions = Omit<Partial<GetReadTextParams>, "answer">;

async function read(name: Name, options: ReadOptions = {}) {
  const docs = await getDocs(name);
  const model = getModel(getVersion("2026-12-15"));
  const params = { answer: docs, model, config: options.project?.config };
  const answer = options.part === "source" ? await composeDocs(params) : docs;
  return getReadText({ answer, part: "docs", page: 1, siteUrl, ...options });
}

test("an agent reads what the server is for", () => {
  // Codex keeps only so many characters.
  expect(INSTRUCTIONS.length).toBeLessThanOrEqual(512);
  expect(INSTRUCTIONS).toMatchInlineSnapshot(
    `"Ariakit has React components and examples, styled with Tailwind CSS. Use these tools when the user wants a part of a user interface, such as a dialog, tabs, a table, a checkbox, a tooltip, or an app shell. Call list first, then read, then add. The examples are to read, and add brings the components that they use. The first call can answer with a sign-in link. Show the link to the user, and call the tool again after they allowed it. Before you build a whole screen with Ariakit, call guide."`,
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
    const text = getListText({ answer, notice: TEST_NOTICE });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15: 3 examples and 1 UI component, as "name: title".
      Call list with a group, such as "dialog", to see when to use each one.

      dialog: Dialog
      dialog/wizard: Wizard (needs Ariakit Plus)
      tabs/nextjs: Tabs with the Next.js App Router (only to read)
      ui/button: Button

      This is a local version of Ariakit."
    `);
  });

  test("one group", async () => {
    const answer = await getList("?group=dialog");
    const text = getListText({ answer, group: "dialog", notice: TEST_NOTICE });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The group "dialog":

      dialog: Dialog
        Use it to ask a person before you delete something.
      dialog/side-sheet: Side sheet
        Use it for filters or settings next to the page.
      dialog/wizard: Wizard (needs Ariakit Plus)
        Use it for a long form with several steps.

      To read one: read({ "name": "dialog" })

      This is a local version of Ariakit."
    `);
  });

  test("the version of a project that is not the newest one", async () => {
    const answer = await getList("?group=ui&version=2026-12-01");
    const project = { ...newProject, config };
    const text = getListText({ answer, group: "ui", project });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-01, the version of this project (the newest is 2026-12-15). The group "ui":
      The newest version can have more names. They come with an update.

      ui/badge: Badge
        Use it for a short label.
      ui/button: Button
        Use it for an action on the page.
      ui/card: Card
        Use it for a box with a shadow.
      ui/dialog: Dialog
        Use it for content above the page.
      ui/frame: Frame
        Use it for a box around some content.
      ui/input: Input
        Use it for a text with one line.
      ui/note: Note
        Use it for a text next to the content.
      ui/separator: Separator
        Use it between two sections.
      ui/tip: Tip
        Use it for a short advice.

      To read one: read({ "name": "ui/badge", "project": "/projects/shop" })

      Before you build or change a whole screen, read the design rules once: guide({ "topic": "design" })"
    `);
    expect(getUpdateSuggestion(answer, project)).toMatchInlineSnapshot(
      `"Ariakit has a newer version than this project. Tell the user once, in one sentence, and ask if you can update it. Only after a yes, call update({ "project": "/projects/shop" })"`,
    );
  });

  test("a project without a version", async () => {
    const answer = await getShortList();
    const text = getListText({ answer, project: newProject });
    // It may not get any component of Ariakit.
    expect(text).not.toContain("guide(");
    expect(text.split("\n")[0]).toMatchInlineSnapshot(
      `"Ariakit 2026-12-15, the newest version, because this project has no ariakit.json: 3 examples and 1 UI component, as "name: title"."`,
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
      notice: TEST_NOTICE,
    });
    expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
    expect(getByteLength(text)).toBeGreaterThan(MAX_ANSWER_BYTES - 200);
    expect(text.split("\n").slice(-3).join("\n")).toMatchInlineSnapshot(`
      "The list is longer than one answer. Call list with a group to see the rest: code-block, dialog, frame, input, navigation, tabs, ui

      This is a local version of Ariakit."
    `);
  });
});

test("an agent goes on without a guide that is not there", () => {
  const getText = (similar: Name[]) =>
    getErrorText({
      result: {
        ok: false,
        code: "NAME",
        message: "Unknown topic: color",
        data: { unknown: ["color"], similar },
      },
      tool: "guide",
      now: 0,
    });
  expect(getText(["design"])).toMatchInlineSnapshot(`
    "Unknown topic: color
    These calls work: guide({ "topic": "design" })"
  `);
  expect(getText([])).toMatchInlineSnapshot(`
    "Unknown topic: color
    Without a guide, go on with your task."
  `);
  // The site can be older than this package, also right after a release.
  const text = getErrorText({
    result: {
      ok: false,
      code: "REQUEST",
      message: "There is no address GET /api/cli/v1/guide",
    },
    tool: "guide",
    now: 0,
  });
  expect(text).toMatchInlineSnapshot(`
    "There is no address GET /api/cli/v1/guide
    Without a guide, go on with your task."
  `);
});

test("a guide has its text and the notice", () => {
  const answer = {
    ...guideExample.answer,
    text: "# Design\n\u001b[2J\nRules\n",
  };
  expect(getGuideText(answer, TEST_NOTICE)).toBe(
    `# Design\n[2J\nRules\n\n${TEST_NOTICE}`,
  );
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
    const answer = await read("dialog", { notice: TEST_NOTICE });
    expect(answer.isError).toBeUndefined();
    expect(answer.text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The docs of the example "dialog".
      Use it to ask a person before you delete something.
      Page: https://next.ariakit.com/react/recipes/dialog/
      Packages: @ariakit/react@^0.4.45, clava@^0.7.5

      # Dialog

      A dialog that asks before it deletes a project. The description is connected to the dialog.

      This example is only to read, and add does not write it. To get the UI components that it uses: add({ "names": ["ui/button", "ui/dialog"], "project": "<folder of the app>" })
      The code: read({ "name": "dialog", "part": "source" })

      This is a local version of Ariakit."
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
              <Button $kind="brand">Delete</Button>
            </Dialog>
          </DialogProvider>
        );
      }

      This example is only to read, and add does not write it. To get the UI components that it uses: add({ "names": ["ui/button", "ui/dialog"], "project": "/projects/shop", "folders": { "components": "<folder>" }, "css": "<stylesheet>", "useClient": "<true or false>" })"
    `);
  });

  test("an example with the settings of the project", async () => {
    const imports = { components: "@/ui" };
    const { text } = await read("code-block", {
      part: "source",
      project: {
        ...newProject,
        config: { ...config, imports, useClient: true },
      },
    });
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The source of the example "code-block".
      Use it to show code with colors that the server prepared.
      Page: https://next.ariakit.com/react/recipes/code-block/
      Packages: @types/hast@^3.0.5, hast-util-to-html@^9.0.7
      Call load() of index.server.ts on the server, and pass its result to the example as props.
      In Next.js: Call load() of index.server.ts in a function with "use cache", and pass its result to the example as props.

      // components/code-block-example/index.tsx

      "use client";

      interface ExampleProps {
        html: string;
      }

      export default function Example({ html }: ExampleProps) {
        return <pre dangerouslySetInnerHTML={{ __html: html }} />;
      }

      // components/code-block-example/index.server.ts

      import { highlight } from "@/ui/highlight.server";

      /** Prepares the props of the example on the server. */
      export async function load() {
        return { html: highlight('console.log("Hello")') };
      }

      This example is only to read, and add does not write it. To get the files that it uses: add({ "names": ["code-block"], "project": "/projects/shop" })"
    `);
  });

  test("the docs of a component", async () => {
    const { text } = await read("ui/button");
    expect(text).toMatchInlineSnapshot(`
      "Ariakit 2026-12-15. The docs of the component "ui/button".
      Use it for an action on the page.
      Page: https://next.ariakit.com/react/components/button/
      Packages: clava@^0.7.5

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
      Packages: clava@^0.7.5

      // src/components/ui/button.tsx

      import type { VariantProps } from "clava";
      import { cv, splitProps } from "clava";
      import type { ComponentProps } from "react";

      /** The value of a step on the spacing scale. */
      function getSpacing(value: number | string) {
        return typeof value === "number" ? \`--spacing(\${value})\` : value;
      }

      /** The styles of a button. */
      export const button = cv({
        class: [
          "ui-frame border",
          "ui-control",
          // Touch screens need a larger target.
          "touch-manipulation select-none",
          "ui-button",
          "font-medium",
        ],
        variants: {
          /** The space around the content. */
          $p: (value: number | string) => ({
            style: { "--frame-padding": getSpacing(value) },
          }),
          /** Makes the control as wide as its container. */
          $wide: "w-full",
          /** The look of the button. */
          $kind: {
            plain: "bg-transparent",
            brand: "bg-brand text-white",
            danger: "bg-danger text-white",
          },
        },
        defaultVariants: {
          $p: 2,
          $kind: "plain",
        },
      });

      export interface ButtonProps
        extends ComponentProps<"button">, VariantProps<typeof button> {}

      /**
       * A button that people can press.
       *
       * With \`aria-pressed\`, use \`ui-pressed:\` for the styles of the pressed one.
       */
      export function Button(props: ButtonProps) {
        const [variantProps, rest] = splitProps(props, button);
        return <button type="button" {...button.jsx(variantProps)} {...rest} />;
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
      In Next.js: Call load() of index.server.ts in a function with "use cache", and pass its result to the example as props.

      // src/components/code-block-example/index.tsx

      interface ExampleProps {
        html: string;
      }

      export default function Example({ html }: ExampleProps) {
        return <pre dangerouslySetInnerHTML={{ __html: html }} />;
      }

      // src/components/code-block-example/index.server.ts

      import { highlight } from "../ui/highlight.server";

      /** Prepares the props of the example on the server. */
      export async function load() {
        return { html: highlight('console.log("Hello")') };
      }

      This example is only to read, and add does not write it. To get the files that it uses: add({ "names": ["code-block"], "project": "<folder of the app>" })"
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

      This example is only to read, and add does not write it.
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

      This example is only to read, and add does not write it.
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
      `"This example is only to read, and add does not write it. It also does not bring utils/highlight.server.ts."`,
    );
  });

  test("the source of an example that needs Ariakit Plus", async () => {
    const docs = await getDocs("dialog/wizard");
    const answer = getReadText({
      answer: { ...docs, source: null },
      part: "source",
      page: 1,
      siteUrl,
    });
    expect(answer.isError).toBe(true);
    expect(answer.text).toMatchInlineSnapshot(`
      "The source of "dialog/wizard" needs Ariakit Plus. To read its docs, call read({ "name": "dialog/wizard" })

      This example is only to read, and add does not write it. To get the UI components that it uses: add({ "names": ["ui/button", "ui/dialog"], "project": "<folder of the app>" })"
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
    { name: "an older project", path: newProject.path, isOlder: true },
    { name: "the longest older one", path: longPath, isOlder: true },
  ])(
    "all parts fit the limit, and together they are the text, with $name",
    async ({ path, isOlder }) => {
      const answer = { ...(await getDocs("dialog")), docs };
      if (isOlder) answer.version = "2026-12-01";
      const suggestion = getUpdateSuggestion(answer, { path });
      const parts: string[] = [];
      let page: number | undefined = 1;
      while (page) {
        const { text, isError } = getReadText({
          answer,
          part: "docs",
          page,
          project: { ...newProject, path },
          siteUrl,
          // The server puts it into the first answer.
          suggestion: page === 1 ? suggestion : undefined,
          notice: TEST_NOTICE,
        });
        const hasSuggestion = !!suggestion && text.includes(suggestion);
        expect(hasSuggestion).toBe(!!isOlder && page === 1);
        expect(isError).toBeUndefined();
        expect(getByteLength(text)).toBeLessThanOrEqual(MAX_ANSWER_BYTES);
        const [header = "", ...blocks] = text.split("\n\n");
        const next = /\nNext part: read\(.*"page": (\d+)/.exec(text);
        const footer = next
          ? next.index
          : text.indexOf("\nThis example is only to read");
        parts.push(text.slice(header.length + 2, footer));
        expect(blocks.at(-1)).toBe(TEST_NOTICE);
        page = next ? Number(next[1]) : undefined;
      }
      expect(parts.length).toBeGreaterThan(2);
      expect(parts.join("")).toBe(docs);
      expect(parts.every((part) => part.endsWith("\n"))).toBe(true);
    },
  );

  test("an add between two parts does not move them", async () => {
    const answer = { ...(await getDocs("dialog")), docs };
    const params = { answer, part: "docs", page: 1, siteUrl } as const;
    const project = { ...newProject, config };
    const getPart = (text: string) =>
      /\n\n([\s\S]*)\nNext part/.exec(text)?.[1];
    const before = getReadText({ ...params, project: newProject }).text;
    const after = getReadText({ ...params, project }).text;
    expect(before).toContain("this project has no ariakit.json");
    expect(after).not.toContain("this project has no ariakit.json");
    expect(getPart(after)).toBeTruthy();
    expect(getPart(after)).toBe(getPart(before));
  });

  test("a part says which one it is, and how to read the next", async () => {
    const answer = { ...(await getDocs("dialog")), docs };
    const params = { answer, part: "docs", siteUrl } as const;
    const { text: first } = getReadText({ ...params, page: 1 });
    expect(first.split("\n")[0]).toMatchInlineSnapshot(
      `"Ariakit 2026-12-15. The docs of the example "dialog", part 1 of 4."`,
    );
    expect(first.split("\n").at(-1)).toMatchInlineSnapshot(
      `"Next part: read({ "name": "dialog", "part": "docs", "page": 2 })"`,
    );
    const tooFar = getReadText({ ...params, page: 9 });
    expect(tooFar).toMatchInlineSnapshot(`
      {
        "isError": true,
        "text": "There is no part 9 of the docs of "dialog". The last one: read({ "name": "dialog", "part": "docs", "page": 4 })",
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
    const answer = await getDocs("ui/separator");
    const item = answer.manifest.items["ui/separator"];
    if (!item) throw new Error("No ui/separator");
    const items = {
      "ui/separator": { ...item, use: `Use it.${controls}` },
    };
    const file = `// ${controls}\texport {};\r\n`;
    const params = {
      answer: {
        ...answer,
        manifest: { ...answer.manifest, items },
        docs: `# Separator${controls}\n\tText\n`,
        source: { "components/separator.tsx": file },
      },
      page: 1,
      siteUrl,
      notice,
    };
    const docs = getReadText({ ...params, part: "docs" }).text;
    expect(docs).not.toMatch(anyControl);
    expect(docs).toContain("# Separator[2J\n\tText\n");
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
      "CONFIG",
      { ok: false, code: "CONFIG", message: "ariakit.json is not valid JSON." },
    ],
    [
      "CONFIG, a Git conflict",
      {
        ok: false,
        code: "CONFIG",
        message:
          'ariakit.json has a Git conflict in line 3. Keep the "components" and the "whole" of both sides. If the "version" is different too, keep the older one, and then run update.',
      },
    ],
    [
      "CONFIG, a syntax error",
      {
        ok: false,
        code: "CONFIG",
        message:
          "src/ui/button.tsx has a syntax error in line 3, so nobody can tell your code from ours. Correct it first.",
      },
    ],
    [
      "CONFIG, a name that a file would have twice",
      {
        ok: false,
        code: "CONFIG",
        message:
          "src/ui/list.tsx would have button twice, because our new code needs the same name there. Rename what is there now, and its uses, first.",
      },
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
        message: "Cannot read or write /projects/login.json (EACCES).",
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
    const { path: project } = newProject;
    const texts = errors.map(
      ([title, error]) =>
        `${title}\n${getErrorText({ result: error, tool: "read", project, now })}\n`,
    );
    expect(texts.join("\n")).toMatchInlineSnapshot(`
      "SIGN_IN
      Sign in to your Ariakit account.
      Show this to the user:
      Open https://next.ariakit.com/device?user_code=BCDFGHJK and check that the page shows the code BCDFGHJK.
      The MCP server needs Ariakit Plus. The link works for 30 minutes. Call this tool again after the user allowed it, and not before.

      SIGN_IN, just before the end
      Sign in to your Ariakit account.
      Show this to the user:
      Open https://next.ariakit.com/device?user_code=BCDFGHJK and check that the page shows the code BCDFGHJK.
      The MCP server needs Ariakit Plus. The link works for 1 minute. Call this tool again after the user allowed it, and not before.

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
      Call list({ "project": "/projects/shop" }) for all names.

      NAME, with nothing like it
      Unknown name: modal
      Call list({ "project": "/projects/shop" }) for all names.

      NEEDS_UPDATE
      ui/button-group is new in 2026-12-15.
      To read the newest version, call this tool again without "project". To add it, the project needs an update. Ask the user if you can update the Ariakit files of the project. Only after a yes, call update({ "project": "/projects/shop" })

      VERSION
      The version 2020-01-01 does not exist.
      The version in the ariakit.json of the project is wrong. The Git history of this file has the one from before.

      CONFIG
      ariakit.json is not valid JSON.
      Look at the ariakit.json of the project. Without "project", this tool uses the newest version.

      CONFIG, a Git conflict
      ariakit.json has a Git conflict in line 3. Keep the "components" and the "whole" of both sides. If the "version" is different too, keep the older one, and then run update.
      Ask the user before you change this file. If the versions were different, then call update({ "project": "/projects/shop" })
      After that, call this tool again.

      CONFIG, a syntax error
      src/ui/button.tsx has a syntax error in line 3, so nobody can tell your code from ours. Correct it first.
      Then call this tool again.

      CONFIG, a name that a file would have twice
      src/ui/list.tsx would have button twice, because our new code needs the same name there. Rename what is there now, and its uses, first.
      Then call this tool again.

      INSTALL, which only a command has
      pnpm add did not work.
      Tell the user.

      WRITE
      Cannot read or write /projects/login.json (EACCES).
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
    const project = "/projects/shop";
    expect(getErrorText({ result: error, tool: "list", project, now }))
      .toMatchInlineSnapshot(`
      "Unknown group: dialogs
      Similar groups: dialog
      Call list({ "project": "/projects/shop" }) for all names."
    `);
    const name = "dialog/settings";
    const message = `Unknown group: ${name}`;
    const data = { unknown: [name], similar: ["dialog"] };
    const result = { ...error, message, data };
    expect(getErrorText({ result, tool: "list", project, now }))
      .toMatchInlineSnapshot(`
        "Unknown group: dialog/settings
        To read an example or a UI component, call read({ "name": "dialog/settings", "project": "/projects/shop" })
        Similar groups: dialog
        Call list({ "project": "/projects/shop" }) for all names."
      `);
  });
});
