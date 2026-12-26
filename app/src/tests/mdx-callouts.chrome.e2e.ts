/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "@playwright/test";
import { createNoteAccessibilityReader } from "#app/test-utils/accessibility.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// Playwright computes roles in the page, and it disagrees with the browser for
// an aside in an article, so the landmarks come from the browser tree.
test("renders a GitHub alert as a warning callout", async ({ page }) => {
  test.skip(...withoutPlus);
  await gotoAndSettle(page, "/tailwind/styles/ak-frame/");
  const note = page.getByRole("note");
  await expect(note.getByText("Warning")).toBeVisible();
  await expect(note.getByRole("region", { name: "HTML code" })).toBeVisible();
  const readNotes = await createNoteAccessibilityReader(page);
  const notes = await readNotes();
  const callouts = notes.filter((node) => node.text.includes("radius math"));
  expect(callouts).toHaveLength(1);
  expect(callouts[0]?.role).toBe("note");
  expect(callouts[0]?.text).toMatch(
    /^Warning Border widths affect radius math/,
  );
});

test("renders the title of an alert after the type word", async ({ page }) => {
  await gotoAndSettle(page, "/react/components/styling/");
  const title = "Do not use any selectors that are not listed below";
  await expect(page.getByRole("note").getByText(title)).toBeVisible();
  const readNotes = await createNoteAccessibilityReader(page);
  const notes = await readNotes();
  const callouts = notes.filter((node) => node.text.includes(title));
  expect(callouts).toHaveLength(1);
  expect(callouts[0]?.role).toBe("note");
  expect(callouts[0]?.text).toMatch(new RegExp(`^Warning: ${title}`));
});
