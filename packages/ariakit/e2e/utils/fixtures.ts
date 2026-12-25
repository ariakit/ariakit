import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test as base } from "@playwright/test";
import { getContext } from "./context.ts";
import type { Machine } from "./machine.ts";
import { createMachine, killCommands } from "./machine.ts";

export { expect } from "@playwright/test";

interface Fixtures {
  /** An empty folder for the projects of the test. */
  folder: string;
  /** The computer of the person, without a login. */
  machine: Machine;
}

export const test = base.extend<Fixtures>({
  // Playwright reads the names of the fixtures from this pattern.
  // oxlint-disable-next-line no-empty-pattern
  folder: async ({}, use) => {
    // With a space, as many people have in the name of a folder.
    const folder = mkdtempSync(join(getContext().path, "a test "));
    await use(folder);
    killCommands();
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  },
  machine: async ({ folder }, use) => {
    await use(createMachine(join(folder, "config")));
  },
});

type Area = "CLI" | "Server" | "Update" | "Agents";

/**
 * Marks a test as expected to fail until these areas are ready. Call it before
 * anything that needs them. Each area removes its own name when its part is
 * there, and the last one removes the call.
 */
export function waitForAreas(...areas: [Area, ...Area[]]) {
  test.fail(true, `Waits for ${areas.join(", ")}`);
}
