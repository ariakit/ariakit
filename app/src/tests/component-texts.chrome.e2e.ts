/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";

// The recipe folders that have only the texts of a component for the CLI.
const recipesDir = join(import.meta.dirname, "../recipes");
const names = readdirSync(recipesDir, { withFileTypes: true }).flatMap(
  (entry) => {
    if (!entry.isDirectory()) return [];
    const files = readdirSync(join(recipesDir, entry.name));
    return files.join() === "preview.json" ? entry.name : [];
  },
);

test("a folder with only the texts of a component is not public", async ({
  page,
  request,
}) => {
  expect(names).not.toEqual([]);
  const paths = names.map((name) => `/react/recipes/${name}/`);
  for (const path of paths) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
  }

  // The visual tests take a picture of each preview in this list. A sandbox is
  // not in it, and one can have the name of such a folder.
  const response = await request.get("/previews");
  const previews: string[] = await response.json();
  expect(previews).toContain("/react/previews/dialog");
  for (const name of names) {
    expect(previews).not.toContain(`/react/previews/${name}`);
  }

  // The navigation has a link to each recipe.
  await page.goto("/react/recipes/dialog/");
  const links = await page
    .getByRole("link", { includeHidden: true })
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("href")),
    );
  expect(links).toContain("/react/recipes/avatar/");
  for (const path of paths) {
    expect(links).not.toContain(path);
  }
});
