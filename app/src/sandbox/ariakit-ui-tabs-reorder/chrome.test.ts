import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getTabNames } from "./browser.test-helper.ts";

// The keys that move a tab are the same in every browser. Only the modifier
// differs, between Apple devices and other devices.
function moveTab(key: "ArrowLeft" | "ArrowRight" | "End" | "Home") {
  return userEvent.keyboard(
    `{ControlOrMeta>}{Shift>}{${key}}{/Shift}{/ControlOrMeta}`,
  );
}

test("moves the focused tab with the arrow keys and keeps the focus", async () => {
  const list = page.getByRole("tablist", { name: "Files" });
  const tab = page.getByRole("tab", { name: "utils.ts" });
  tab.element().focus();
  await moveTab("ArrowRight");
  await expect
    .element(
      page.getByText(
        /^Files: 1 move\. index\.ts, tabs\.ariakit\.react\.tsx, README\.md, utils\.ts,/,
      ),
    )
    .toBeVisible();
  expect(getTabNames(list).slice(0, 4)).toEqual([
    "index.ts",
    "tabs.ariakit.react.tsx",
    "README.md",
    "utils.ts",
  ]);
  await expect.element(tab).toHaveFocus();
  await expect
    .element(page.getByRole("status").filter({ hasText: "utils.ts" }))
    .toHaveTextContent("utils.ts moved to position 4 of 7");
  // The tab passes a disabled tab.
  await moveTab("ArrowRight");
  await expect
    .element(
      page.getByText(
        /^Files: 2 moves\..* README\.md, package\.json, utils\.ts, tsconfig\.json,/,
      ),
    )
    .toBeVisible();
  expect(getTabNames(list).slice(3, 5)).toEqual(["package.json", "utils.ts"]);
  await expect.element(tab).toHaveFocus();
  await moveTab("ArrowLeft");
  await expect
    .element(
      page.getByText(
        /^Files: 3 moves\..* README\.md, utils\.ts, package\.json,/,
      ),
    )
    .toBeVisible();
});

test("moves the focused tab to the ends with Home and End", async () => {
  const list = page.getByRole("tablist", { name: "Files" });
  const tab = page.getByRole("tab", { name: "utils.ts" });
  tab.element().focus();
  await moveTab("End");
  await expect
    .poll(() => getTabNames(list))
    .toEqual([
      "index.ts",
      "tabs.ariakit.react.tsx",
      "README.md",
      "package.json",
      "tsconfig.json",
      "vite.config.ts",
      "utils.ts",
    ]);
  await expect.element(tab).toHaveFocus();
  // The strip keeps the tab in view at its new place.
  await expect.element(tab).toBeInViewport({ ratio: 1 });
  await moveTab("Home");
  await expect
    .poll(() => getTabNames(list))
    .toEqual([
      "utils.ts",
      "index.ts",
      "tabs.ariakit.react.tsx",
      "README.md",
      "package.json",
      "tsconfig.json",
      "vite.config.ts",
    ]);
  await expect.element(tab).toHaveFocus();
  await expect.element(tab).toBeInViewport({ ratio: 1 });
  await expect.element(page.getByText(/^Files: 2 moves\./)).toBeVisible();
});

test("moves the focus, and not the tab, with a plain arrow key", async () => {
  page.getByRole("tab", { name: "index.ts" }).element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "tabs.ariakit.react.tsx" }))
    .toHaveFocus();
  await expect.element(page.getByText(/^Files: 0 moves\./)).toBeVisible();
});

test("moves a tab toward the end with the Left Arrow key from right to left", async () => {
  const tab = page.getByRole("tab", { name: "Home" });
  tab.element().focus();
  await moveTab("ArrowLeft");
  await expect
    .element(page.getByText("Pages: 1 move. Search, Home, Settings"))
    .toBeVisible();
  await expect.element(tab).toHaveFocus();
});

test("keeps a disabled tab and the tabs of a list without onReorder", async () => {
  const disabled = page.getByRole("tab", { name: "package.json" });
  disabled.element().focus();
  await moveTab("ArrowLeft");
  // The key doesn't move the focus either, as a plain arrow key would.
  await expect.element(disabled).toHaveFocus();
  expect(getTabNames(page.getByRole("tablist", { name: "Files" }))[4]).toBe(
    "package.json",
  );
  await expect.element(page.getByText(/^Files: 0 moves\./)).toBeVisible();
  page.getByRole("tab", { name: "index.ts" }).element().focus();
  await moveTab("ArrowRight");
  // Only the second key press moved a tab.
  await expect
    .element(
      page.getByText(
        /^Files: 1 move\. tabs\.ariakit\.react\.tsx, index\.ts, utils\.ts, README\.md, package\.json,/,
      ),
    )
    .toBeVisible();
  page.getByRole("tab", { name: "One" }).element().focus();
  await moveTab("End");
  await expect
    .poll(() => getTabNames(page.getByRole("tablist", { name: "Fixed tabs" })))
    .toEqual(["One", "Two", "Three"]);
});

test("keeps the focus on a tab of the tabs prop that moves", async () => {
  const list = page.getByRole("tablist", { name: "Panes" });
  const tab = page.getByRole("tab", { name: "Editor" });
  tab.element().focus();
  await moveTab("ArrowRight");
  await expect
    .element(page.getByText("Panes: 1 move. Terminal, Editor, Output"))
    .toBeVisible();
  await expect.element(tab).toHaveFocus();
  expect(getTabNames(list)).toEqual(["Terminal", "Editor", "Output"]);
  // The next key moves the same tab again.
  await moveTab("ArrowRight");
  await expect
    .element(page.getByText("Panes: 2 moves. Terminal, Output, Editor"))
    .toBeVisible();
  expect(getTabNames(list)).toEqual(["Terminal", "Output", "Editor"]);
});
