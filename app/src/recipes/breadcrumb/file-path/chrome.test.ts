import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox, hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  denyClipboardWrite,
  testClipboard,
} from "#app/test-utils/browser/clipboard.ts";

test("says when the path can't be copied", async () => {
  await denyClipboardWrite();
  const copy = page.getByRole("button", { name: "Copy path" });
  await hoverOver(copy);
  await expect
    .element(page.getByRole("tooltip", { name: "Copy path" }))
    .toBeVisible();
  await copy.click();
  await expect
    .element(page.getByRole("tooltip", { name: "Couldn't copy the path" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Couldn't copy the path" }))
    .toBeVisible();
  await expect.element(copy, { timeout: 4000 }).toBeVisible();
});

test("adds no space beside a short clipped step", () => {
  const edges = [
    getBox(page.getByRole("link", { name: "src" })).right,
    page
      .getByRole("link", { name: "src" })
      .element()
      .parentElement?.getBoundingClientRect().right,
  ];
  expect(edges[1]).toBe(edges[0]);
});

test("keeps short folders whole at the minimum width of each step", async () => {
  await page.viewport(280, 600);
  const isClipped = (name: string) =>
    page
      .getByRole("link", { name })
      .getByCss(".ui-breadcrumb-label--truncate")
      .element().scrollHeight >
    page
      .getByRole("link", { name })
      .getByCss(".ui-breadcrumb-label--truncate")
      .element().clientHeight;
  await expect.poll(() => isClipped("components")).toBe(true);
  // The minimum holds three characters, so these labels show all of their text,
  // and a longer one has room for a letter and the ellipsis.
  expect(isClipped("src")).toBe(false);
  expect(isClipped("ui")).toBe(false);
});

test("names the icon button with a tooltip", async () => {
  await page.getByRole("button", { name: "Copy path" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Copy path" }))
    .toBeVisible();
});

testClipboard("copies the whole path", async ({ clipboard }) => {
  const copy = page.getByRole("button", { name: "Copy path" });
  await hoverOver(copy);
  await expect
    .element(page.getByRole("tooltip", { name: "Copy path" }))
    .toBeVisible();
  await copy.click();
  await expect
    .element(page.getByRole("tooltip", { name: "Copied" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Copied" }))
    .toBeVisible();
  const copied = await clipboard.readText();
  expect(copied).toBe("src/components/ui/breadcrumb.tsx");
  await expect.element(copy, { timeout: 4000 }).toBeVisible();
});

test("links each folder and marks the file", async () => {
  const trail = page.getByRole("navigation", { name: "File path" });
  await expect
    .element(trail.getByRole("link", { name: "src" }))
    .toHaveAttribute("href", "#src");
  await expect
    .element(trail.getByRole("link", { name: "components" }))
    .toHaveAttribute("href", "#components");
  await expect
    .element(trail.getByRole("link", { name: "ui" }))
    .toHaveAttribute("href", "#ui");
  await expect
    .element(trail.getByText("breadcrumb.tsx"))
    .toHaveAttribute("aria-current", "page");
});
