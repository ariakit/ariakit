import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

test("scrolls the file tabs with a button and keeps focus on the tab", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  const list = page.getByRole("tablist", { name: "Files" });
  const selected = page.getByRole("tab", { name: "todo-app.tsx" });
  await selected.click();
  await expect
    .element(page.getByRole("button", { name: "Previous tabs" }))
    .not.toBeInTheDocument();
  // The buttons follow the tab list in the Tab order, before the code.
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Next tabs" }))
    .toHaveFocus();
  selected.element().focus();
  await page.getByRole("button", { name: "Next tabs" }).click();
  await expect.poll(() => list.element().scrollLeft).toBeGreaterThan(0);
  await expect.element(selected).toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Previous tabs" }))
    .toBeVisible();
});

test("scrolls the tab that the keyboard selects into view", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  const last = page.getByRole("tab", { name: "todos.json" });
  await expect.element(last).not.toBeInViewport({ ratio: 1 });
  await page.getByRole("tab", { name: "todo-app.tsx" }).click();
  await userEvent.keyboard("{End}");
  await expect.element(last).toHaveFocus();
  await expect.element(last).toBeInViewport({ ratio: 1 });
  await expect
    .element(page.getByRole("tabpanel", { name: "todos.json" }))
    .toBeVisible();
});

test("renders the scroll buttons outside the tab list", async () => {
  const list = page.getByRole("tablist", { name: "Files" });
  for (const name of ["Previous tabs", "Next tabs"]) {
    const options = { name, includeHidden: true };
    await expect.element(page.getByRole("button", options)).toBeInTheDocument();
    await expect
      .element(list.getByRole("button", options))
      .not.toBeInTheDocument();
  }
});

testClipboard("copies the last file", async ({ clipboard }) => {
  await page.getByRole("tab", { name: "todo-app.tsx" }).click();
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("tab", { name: "todos.json" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "todos.json" }))
    .toBeVisible();
  await page.getByRole("button", { name: "Copy todos.json" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copied" }))
    .toBeInTheDocument();
  expect(await clipboard.readText()).toMatch(/^\[\n {2}\{ "id": "1"/);
});
