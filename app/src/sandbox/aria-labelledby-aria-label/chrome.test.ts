import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("dialog with aria-label has no aria-labelledby", async () => {
  await page.getByRole("button", { name: "Open dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "Custom dialog label" });
  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog)
    .toHaveAttribute("aria-label", "Custom dialog label");
  await expect.element(dialog).not.toHaveAttribute("aria-labelledby");
});

test("tab panel with aria-label has no aria-labelledby", async () => {
  const panel = page.getByRole("tabpanel", { name: "Custom panel label" });
  await expect.element(panel).toBeVisible();
  await expect
    .element(panel)
    .toHaveAttribute("aria-label", "Custom panel label");
  await expect.element(panel).not.toHaveAttribute("aria-labelledby");
});

test("select with aria-label has no aria-labelledby", async () => {
  const select = page.getByRole("combobox", { name: "Custom select label" });
  await expect.element(select).toBeVisible();
  await expect
    .element(select)
    .toHaveAttribute("aria-label", "Custom select label");
  await expect.element(select).not.toHaveAttribute("aria-labelledby");
});

test("select list with aria-label has no aria-labelledby", async () => {
  await page.getByRole("combobox", { name: "Custom select label" }).click();
  const listbox = page.getByRole("listbox", { name: "Custom list label" });
  await expect.element(listbox).toBeVisible();
  await expect
    .element(listbox)
    .toHaveAttribute("aria-label", "Custom list label");
  await expect.element(listbox).not.toHaveAttribute("aria-labelledby");
});

test("form input with aria-label has no aria-labelledby", async () => {
  const input = page.getByRole("textbox", { name: "Custom input label" });
  await expect.element(input).toBeVisible();
  await expect
    .element(input)
    .toHaveAttribute("aria-label", "Custom input label");
  await expect.element(input).not.toHaveAttribute("aria-labelledby");
});

test("group with aria-label has no aria-labelledby", async () => {
  const group = page.getByRole("group", { name: "Custom group label" });
  await expect.element(group).toBeVisible();
  await expect
    .element(group)
    .toHaveAttribute("aria-label", "Custom group label");
  await expect.element(group).not.toHaveAttribute("aria-labelledby");
});

test("tooltip anchor with aria-label has no aria-labelledby", async () => {
  const anchor = page.getByRole("button", { name: "Custom anchor label" });
  await expect.element(anchor).toBeVisible();
  await expect
    .element(anchor)
    .toHaveAttribute("aria-label", "Custom anchor label");
  await expect.element(anchor).not.toHaveAttribute("aria-labelledby");
});

test("tag list with aria-label has no aria-labelledby", async () => {
  // Playwright filters an initially empty display: contents list from default
  // role queries.
  // https://github.com/ariakit/ariakit/issues/7164
  const listbox = page.getByRole("listbox", {
    name: "Custom tag list label",
    includeHidden: true,
  });
  await expect.element(listbox).toBeInTheDocument();
  await expect
    .element(listbox)
    .toHaveAttribute("aria-label", "Custom tag list label");
  await expect.element(listbox).not.toHaveAttribute("aria-labelledby");
});

test("tag control with aria-label has no aria-labelledby", async () => {
  const group = page.getByRole("group", { name: "Custom tag control label" });
  await expect.element(group).toBeInTheDocument();
  await expect
    .element(group)
    .toHaveAttribute("aria-label", "Custom tag control label");
  await expect.element(group).not.toHaveAttribute("aria-labelledby");
});

test("tab panel without aria-label preserves aria-labelledby", async () => {
  await page.getByRole("tab", { name: "Tab 2" }).click();
  const panel = page.getByRole("tabpanel", { name: "Tab 2" });
  await expect.element(panel).toBeVisible();
  await expect.element(panel).not.toHaveAttribute("aria-label");
  await expect.element(panel).toHaveAttribute("aria-labelledby");
});

test("group with explicit aria-labelledby preserves user value", async () => {
  const group = page.getByRole("group", { name: "Explicit label" });
  await expect.element(group).toBeVisible();
  await expect
    .element(group)
    .toHaveAttribute("aria-labelledby", "explicit-labelledby");
});
