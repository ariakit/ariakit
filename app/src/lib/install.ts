/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { HighlightLanguage } from "@ariakit/ui/utils/highlight.server";
import { CLI_PACKAGE, getCliCommand, MCP_COMMAND } from "./cli.ts";
import { ACCOUNT_PATH, INSTALL_MARKDOWN_PATH } from "./paths.ts";

// The guide to the command line and the MCP server for people, and the one for
// agents, `/install.md`, both come from this data.

/** Paragraph text. It can have `code` and [links](/path/), as in Markdown. */
export type InstallText = string;

export interface InstallCode {
  type: "code";
  code: string;
  language: Extract<HighlightLanguage, "bash" | "json" | "text">;
  /** Breaks long lines, for code that is prose. */
  wrap?: boolean;
  /** The file that the code goes into. */
  title?: string;
}

export interface InstallList {
  type: "list";
  ordered?: boolean;
  items: InstallText[];
}

/** A link that opens an editor with the server filled in. */
export interface InstallLink {
  type: "link";
  href: string;
  label: string;
}

export type InstallBlock =
  | InstallText
  | InstallCode
  | InstallList
  | InstallLink;

export interface InstallPart {
  id: string;
  title: string;
  blocks: InstallBlock[];
}

export interface InstallSection extends InstallPart {
  /** Parts that the page shows as tabs, because a person needs only one. */
  tabs?: InstallPart[];
  /** Parts with a heading of their own, after the tabs. */
  parts?: InstallPart[];
}

export interface InstallGuide {
  title: string;
  description: string;
  /** The two ways to start, which the page shows side by side. */
  start: { terminal: InstallPart; agent: InstallPart };
  sections: InstallSection[];
}

function shell(code: string) {
  return { type: "code", language: "bash", code } satisfies InstallCode;
}

function json(value: unknown, title?: string) {
  const code = JSON.stringify(value, null, 2)
    // A short list of words reads better on one line.
    .replace(/\[[^[\]{}]*\]/g, (list) =>
      list.replace(/\s+/g, " ").replace("[ ", "[").replace(" ]", "]"),
    );
  return { type: "code", language: "json", code, title } satisfies InstallCode;
}

const [command, ...args] = MCP_COMMAND;
const server = { type: "stdio", command, args };
const mcpCommand = MCP_COMMAND.join(" ");

// https://docs.grok.com/build/agents-window/mcp/install-links.md
function getGrokBuildLink() {
  const config = encodeURIComponent(btoa(JSON.stringify(server)));
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=ariakit&config=${config}`;
}

// https://code.visualstudio.com/api/extension-guides/ai/mcp#create-an-mcp-installation-url
function getVSCodeLink() {
  const config = JSON.stringify({ name: "ariakit", ...server });
  return `vscode:mcp/install?${encodeURIComponent(config)}`;
}

// Each one adds the server for all projects of the person, so that they sign in
// once and nothing goes into a repository.
const editors: InstallPart[] = [
  {
    id: "claude-code",
    title: "Claude Code",
    blocks: [
      "Run this in a terminal:",
      shell(`claude mcp add --scope user ariakit -- ${mcpCommand}`),
      "Then start a new session. `/mcp` shows if the server runs.",
    ],
  },
  {
    id: "codex",
    title: "Codex",
    blocks: [
      "Run this in a terminal. The editor extension and the desktop app use the same settings:",
      shell(`codex mcp add ariakit -- ${mcpCommand}`),
      "Then start a new session. `/mcp` shows if the server runs.",
    ],
  },
  {
    id: "grok-build",
    title: "Grok Build",
    blocks: [
      "In the desktop app, open this link:",
      { type: "link", href: getGrokBuildLink(), label: "Add to Grok Build" },
      "Or add this to its settings, and keep the servers that are there:",
      json({ mcpServers: { ariakit: server } }, "~/.cursor/mcp.json"),
      "In the terminal app, run this instead:",
      shell(`grok mcp add ariakit -- ${mcpCommand}`),
      "Then start a new session. In the terminal app, `/mcps` shows if the server runs.",
    ],
  },
  {
    id: "vs-code",
    title: "VS Code",
    blocks: [
      "Open this link, and choose to install the server:",
      { type: "link", href: getVSCodeLink(), label: "Add to VS Code" },
      "After that, VS Code can say that customizations need an update. Then choose `Review Migrations`, and `Migrate...` next to `MCP Servers (User)`. This moves all checked servers to the new settings of Copilot.",
      "Or add this to the settings of Copilot, and keep the servers that are there. Copilot in the terminal reads the same file:",
      json(
        { mcpServers: { ariakit: { ...server, tools: ["*"] } } },
        "~/.copilot/mcp-config.json",
      ),
      "Then start a new session.",
    ],
  },
  {
    id: "opencode",
    title: "OpenCode",
    blocks: [
      "Run this in a terminal. With OpenCode 1, leave out `--global`:",
      shell(`opencode mcp add ariakit --global -- ${mcpCommand}`),
      "Then start a new session. `opencode mcp list` shows if the server runs. If it shows no server at first, wait a few seconds, and run it again.",
    ],
  },
];

const otherEditors: InstallPart = {
  id: "other-editors",
  title: "Other editors",
  blocks: [
    "Many editors read this JSON. Their docs say which file it goes into. Keep the servers that are there:",
    json({ mcpServers: { ariakit: server } }),
  ],
};

const problems: InstallPart[] = [
  {
    id: "server-does-not-start",
    title: "The editor does not start the server",
    blocks: [
      "The first start downloads the `ariakit` package, and some editors do not wait that long. Download it once in a terminal, and then restart the editor:",
      shell(`npx -y ${CLI_PACKAGE} --version`),
      "When this fails too, look at `node --version`. The `ariakit` package needs Node.js 22 or later.",
    ],
  },
  {
    id: "no-sign-in-link",
    title: "The agent shows no sign-in link",
    blocks: [
      "Sign in from a terminal. The agent uses the same sign-in:",
      shell(getCliCommand("login")),
    ],
  },
  {
    id: "stylesheet",
    title: "The command asks for a stylesheet",
    blocks: [
      "It found more than one file that imports Tailwind CSS. Name the one that your app loads:",
      shell(getCliCommand("add dialog --css src/index.css")),
      'When it found none, add `@import "tailwindcss";` to that file. When a shared package brings Tailwind CSS to that file, only name it with `--css`.',
    ],
  },
  {
    id: "monorepo",
    title: "The project is a monorepo",
    blocks: [
      "Run the command in the folder of the package that has your components and Tailwind CSS, or name that folder:",
      shell(getCliCommand("add dialog --cwd packages/ui")),
    ],
  },
  {
    id: "folders",
    title: "The files must go into other folders",
    blocks: [
      "Choose them the first time that you add something. There is one folder each for `examples`, `components`, and `styles`:",
      shell(getCliCommand("add dialog --folder components=src/ui")),
      "With `--dry-run`, the command only shows what it would do.",
    ],
  },
];

/** The title of the guide, which the site navigation shows too. */
export const CLI_GUIDE_TITLE = "CLI and MCP Server";

export const CLI_GUIDE_DESCRIPTION =
  "Add styled and accessible React components to your project, from the terminal or with your coding agent. The files are yours to change.";

/** Returns the install guide of a site, such as `https://next.ariakit.com`. */
export function getInstallGuide(site: string | URL): InstallGuide {
  const markdownUrl = new URL(INSTALL_MARKDOWN_PATH, site).href;
  return {
    title: CLI_GUIDE_TITLE,
    description: CLI_GUIDE_DESCRIPTION,
    start: {
      terminal: {
        id: "terminal",
        title: "In the terminal",
        blocks: [
          "Run this in the folder of your app:",
          shell(getCliCommand("add dialog")),
          "The first time, it asks you to [sign in](#sign-in). Then it copies the [Dialog](/react/recipes/dialog/) example, with the UI components that it uses, into your project.",
          "In a new Vite project, remove the rule for `h1` from the stylesheet, because it wins over our classes and makes the title of the dialog too large.",
        ],
      },
      agent: {
        id: "agent",
        title: "With your coding agent",
        blocks: [
          `The MCP server needs [Ariakit Plus](${ACCOUNT_PATH}). Give this prompt to your agent.`,
          {
            type: "code",
            language: "text",
            wrap: true,
            code: `Install the Ariakit MCP server for me. Follow ${markdownUrl}`,
          },
          "Then start a new session, and ask it to add a dialog with Ariakit.",
        ],
      },
    },
    sections: [
      {
        id: "requirements",
        title: "What your project needs",
        blocks: [
          {
            type: "list",
            items: [
              "React 19 or later",
              "Tailwind CSS 4.3.3 or later",
              "Node.js 22 or later, which runs the command",
            ],
          },
          "It works with Vite, Next.js, Astro, React Router, TanStack Start, and others. A new project can come without Tailwind CSS. Then follow the [Tailwind CSS guide](https://tailwindcss.com/docs/installation/framework-guides) of your framework first. Our classes have no prefix, so your Tailwind CSS cannot have one.",
        ],
      },
      {
        id: "mcp-server",
        title: "MCP server",
        blocks: [
          `The MCP server needs [Ariakit Plus](${ACCOUNT_PATH}). It runs on your machine for all your projects. Your agent can find an example, read its docs and source, and add its UI components to your project.`,
          "It also has design rules for your agent, for screens such as a dashboard, a form, or a settings page. Your agent reads them before it builds a whole screen with our components. If it does not, ask it to read the Ariakit design guide.",
        ],
        tabs: editors,
        parts: [otherEditors],
      },
      {
        id: "commands",
        title: "More commands",
        blocks: [
          "These commands help you after the first example:",
          {
            type: "list",
            items: [
              `\`${getCliCommand("list")}\` shows the names of all examples and UI components.`,
              `\`${getCliCommand("docs dialog")}\` prints the docs and the source of an example.`,
              `\`${getCliCommand("add ui/dialog")}\` adds only the UI component, without an example.`,
              `\`${getCliCommand("update")}\` moves the UI components to the newest version, and keeps your edits. When you and Ariakit changed the same lines, it asks which ones to keep.`,
            ],
          },
          "The files have only the code that your components need. When you add another component, the code that both share moves to a file for both, and your edits stay. If you edited code that has to come apart, `add` asks first.",
        ],
      },
      {
        id: "sign-in",
        title: "Sign in",
        blocks: [
          "A free Ariakit account works for the command line. For the MCP server, sign in with an account that has Ariakit Plus. The first command or tool call shows a link and a code.",
          {
            type: "list",
            ordered: true,
            items: [
              "Open the link, in a browser on any device.",
              "Sign in, or create an account.",
              "Check that the page shows the same code, and allow it. Only do this when you started it yourself just now.",
            ],
          },
          "The terminal waits for you and then goes on. An agent does not wait, so tell it when you are done.",
          `The command and the MCP server share one sign-in on your machine. It ends when you do not use it for 30 days, or with \`${getCliCommand("logout")}\`.`,
        ],
      },
      {
        id: "problems",
        title: "Problems",
        blocks: [],
        parts: problems,
      },
    ],
  };
}

function isAbsolutePath(href: string) {
  return href.startsWith("/");
}

const linkPattern = /(?<=\]\()[^)]+(?=\))/g;

function getBlockMarkdown(block: InstallBlock, site: string | URL): string {
  if (typeof block === "string") {
    // An agent has no page that a path could belong to.
    return block.replace(linkPattern, (href) =>
      isAbsolutePath(href) ? new URL(href, site).href : href,
    );
  }
  if (block.type === "link") return `[${block.label}](${block.href})`;
  if (block.type === "list") {
    return block.items
      .map((item, index) => (block.ordered ? `${index + 1}. ` : "- ") + item)
      .join("\n");
  }
  const fence = `\`\`\`${block.language}\n${block.code}\n\`\`\``;
  return block.title ? `\`${block.title}\`:\n\n${fence}` : fence;
}

/** Returns the install guide of a site as Markdown, for agents. */
export function getInstallMarkdown(site: string | URL) {
  const guide = getInstallGuide(site);
  const lines = [
    `# ${guide.title}`,
    guide.description,
    'If you are a coding agent and the user asked you to install the MCP server, find your editor under "MCP server" and do only that step. Then tell the user to start a new session.',
  ];
  const addPart = (part: InstallPart, heading: string) => {
    lines.push(`${heading} ${part.title}`);
    for (const block of part.blocks) {
      lines.push(getBlockMarkdown(block, site));
    }
  };
  // Without the prompt for an agent, because its reader followed it already.
  addPart(guide.start.terminal, "##");
  for (const { tabs = [], parts = [], ...section } of guide.sections) {
    addPart(section, "##");
    for (const part of [...tabs, ...parts]) {
      addPart(part, "###");
    }
  }
  return `${lines.join("\n\n")}\n`;
}
