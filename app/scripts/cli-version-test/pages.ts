/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { spawn } from "node:child_process";
import { randomInt } from "node:crypto";
import { createServer } from "node:net";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";
import type { Name } from "ariakit/protocol";
import type { Project, ProjectKind } from "./projects.ts";

const colorSchemes = ["light", "dark"] as const;

// Chromium 158 and 159 lose the hue when they convert some colors near gray, so
// that a text can have another color in Next.js, which rewrites the colors for
// older browsers.
// https://issues.chromium.org/issues/581485540
const FIRST_CHROMIUM_WITH_RIGHT_COLORS = 160;

// Each difference takes 10 seconds, so one in all examples would take longer
// than the job in CI can.
const MAX_PROBLEMS = 20;

interface PageElement {
  /** The start of the element, as `<tag class>`. */
  element: string;
  color: string;
  /** The text color on white and on black, as red, green, and blue. */
  pixels: number[];
}

interface Server {
  url: string;
  [Symbol.dispose]: () => void;
}

// On macOS, a server on one of these does not stop a server on another one.
const hosts = ["::", "0.0.0.0", "::1", "127.0.0.1"];

function isInUse(port: number, host: string) {
  return new Promise<boolean>((done) => {
    const server = createServer();
    // Windows says EACCES for a port that it keeps for itself. Another error
    // means that this machine has no such address, as in a container without
    // IPv6.
    server.once("error", (error: NodeJS.ErrnoException) => {
      done(error.code === "EADDRINUSE" || error.code === "EACCES");
    });
    server.listen(port, host, () => {
      server.close(() => done(false));
    });
  });
}

async function isFree(port: number) {
  for (const host of hosts) {
    if (await isInUse(port, host)) return false;
  }
  return true;
}

export async function getFreePort() {
  for (let i = 0; i < 100; i++) {
    // The system gives out ports from 32768 on Linux, and from 49152 on macOS
    // and Windows. One of these could go to another program before our server
    // starts, such as to workerd, which asks for ports of its own.
    const port = randomInt(20_000, 30_000);
    if (await isFree(port)) return port;
  }
  throw new Error("There is no free port");
}

function getServerArgs(kind: ProjectKind, port: string) {
  if (kind === "next") {
    return ["next/dist/bin/next", "start", "--port", port];
  }
  return ["vite/bin/vite.js", "preview", "--port", port, "--strictPort"];
}

/** Serves the build of a project. */
export async function startServer({ kind, dir }: Project): Promise<Server> {
  const port = await getFreePort();
  const [bin = "", ...args] = getServerArgs(kind, `${port}`);
  const child = spawn(
    process.execPath,
    [join(dir, "node_modules", bin), ...args],
    { cwd: dir, stdio: "ignore" },
  );
  const server = {
    url: `http://localhost:${port}`,
    [Symbol.dispose]: () => {
      child.kill();
    },
  };
  const end = performance.now() + 30_000;
  while (performance.now() < end) {
    const response = await fetch(server.url).catch(() => null);
    if (response) return server;
    if (child.exitCode != null) break;
    await new Promise((done) => {
      setTimeout(done, 100);
    });
  }
  server[Symbol.dispose]();
  throw new Error(`The server of the ${kind} project did not start`);
}

function getPageUrl({ kind }: Project, { url }: Server, name: Name) {
  if (kind === "next") return `${url}/${name}`;
  return `${url}/?name=${encodeURIComponent(name)}`;
}

async function openPage(page: Page, url: string) {
  await page.goto(url);
  // React adds this key to each element that it made or took over.
  await page.waitForFunction(() => {
    const element = document.querySelector("#example > *");
    return !!element && Object.keys(element).join().includes("__reactFiber");
  });
}

function readElements(page: Page): Promise<PageElement[]> {
  return page.evaluate(() => {
    const canvas = new OffscreenCanvas(1, 1);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("The page has no canvas");
    const cache = new Map<string, number[]>();
    const paint = (color: string) => {
      const pixels = ["white", "black"].flatMap((background) => {
        for (const style of [background, color]) {
          context.fillStyle = style;
          context.fillRect(0, 0, 1, 1);
        }
        return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3);
      });
      cache.set(color, pixels);
      return pixels;
    };
    const ignored = "script, style, template, next-route-announcer";
    const elements = Array.from(document.body.querySelectorAll("*"));
    return elements
      .filter((element) => !element.closest(ignored))
      .map((element) => {
        const { color } = getComputedStyle(element);
        const className = element.getAttribute("class") ?? "";
        return {
          element: `<${element.localName} ${className}>`,
          color,
          pixels: cache.get(color) ?? paint(color),
        };
      });
  });
}

/** Next.js writes some colors in another way, which rounds their numbers. */
function isSameColor(first: PageElement, second: PageElement) {
  return first.pixels.every(
    (value, i) => Math.abs(value - (second.pixels[i] ?? 0)) <= 2,
  );
}

/** Returns the first difference between the elements of two pages. */
function compareElements(
  first: PageElement[],
  second: PageElement[],
  hasColors: boolean,
) {
  for (const [i, item] of first.entries()) {
    const other = second[i];
    if (other?.element !== item.element) {
      return `${item.element} is ${other?.element ?? "missing"} in Next.js`;
    }
    if (hasColors && !isSameColor(item, other)) {
      return `${item.element} has the text color ${item.color} in Vite, and ${other.color} in Next.js`;
    }
  }
  const extra = second[first.length];
  if (!extra) return "";
  return `${extra.element} is only in Next.js`;
}

/**
 * Compares two pages until they are the same, because highlighted code and
 * effects can be late on a slow machine.
 */
async function comparePages(first: Page, second: Page, hasColors: boolean) {
  let difference = "";
  for (let i = 0; i < 100; i++) {
    const elements = await Promise.all([
      readElements(first),
      readElements(second),
    ]);
    difference = compareElements(...elements, hasColors);
    if (!difference) return "";
    await first.waitForTimeout(100);
  }
  return difference;
}

/** Adds each message of the console and each error of a page to a list. */
function watchPage(page: Page, addMessage: (text: string) => void) {
  page.on("pageerror", (error) => addMessage(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error" && message.type() !== "warning") return;
    addMessage(message.text());
  });
  page.on("response", (response) => {
    if (response.ok() || response.status() === 304) return;
    addMessage(`${response.status()} ${response.url()}`);
  });
}

/** Leaves out the network, so that a slow image of an example is no error. */
async function blockNetwork(context: BrowserContext) {
  await context.route(
    (url) => url.hostname !== "localhost",
    (route) => route.fulfill({ status: 200, body: "" }),
  );
}

/**
 * Opens the page of each example in both projects, in light and in dark mode.
 * Returns a line for each problem: a message in the console, and an element or
 * a text color that is not the same in both projects.
 */
export async function checkPages(
  vite: Project,
  next: Project,
  names: Name[],
): Promise<string[]> {
  using viteServer = await startServer(vite);
  using nextServer = await startServer(next);
  await using browser = await chromium.launch();
  const version = browser.version();
  const hasColors =
    Number.parseInt(version, 10) >= FIRST_CHROMIUM_WITH_RIGHT_COLORS;
  if (!hasColors) {
    console.log(
      `Chromium ${version} has a bug with colors near gray, so this does not compare the text colors.`,
    );
  }
  const problems = new Set<string>();
  const queue = [...names];

  const work = async () => {
    const context = await browser.newContext({
      viewport: { width: 1200, height: 800 },
      reducedMotion: "reduce",
    });
    await blockNetwork(context);
    await context.clock.install();
    let current = "";
    const createPage = async (label: string) => {
      const page = await context.newPage();
      watchPage(page, (text) => {
        problems.add(`${current} in ${label}: ${text}`);
      });
      return page;
    };
    const vitePage = await createPage("Vite");
    const nextPage = await createPage("Next.js");
    while (problems.size < MAX_PROBLEMS) {
      const name = queue.shift();
      if (!name) break;
      try {
        // Until the last example is closed, its messages must have its name.
        await vitePage.goto("about:blank");
        await nextPage.goto("about:blank");
        current = name;
        await Promise.all([
          openPage(vitePage, getPageUrl(vite, viteServer, name)),
          openPage(nextPage, getPageUrl(next, nextServer, name)),
        ]);
        for (const colorScheme of colorSchemes) {
          await vitePage.emulateMedia({ colorScheme });
          await nextPage.emulateMedia({ colorScheme });
          // Some examples show their content after a few seconds.
          await context.clock.fastForward(5000);
          const difference = await comparePages(vitePage, nextPage, hasColors);
          if (!difference) continue;
          problems.add(`${name} in ${colorScheme} mode: ${difference}`);
        }
      } catch (error) {
        if (!browser.isConnected()) throw error;
        problems.add(`${name}: ${String(error)}`);
      }
    }
  };

  await Promise.all(Array.from({ length: availableParallelism() }, work));
  const lines = [...problems].sort();
  if (!queue.length) return lines;
  return [...lines, `${queue.length} more pages were not checked`];
}
