import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { addStyle } from "#app/test-utils/browser.ts";

test("show/hide on click", async () => {
  const button = page.getByRole("button", { name: "Options" });

  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await button.click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect.element(page.getByRole("menu")).toHaveFocus();
  await button.click();
  await expect.element(button).toHaveFocus();
  await expect
    .element(page.getByRole("menu", { includeHidden: true }))
    .toBeVisible();
  await expect
    .element(page.getByRole("menu", { includeHidden: true }))
    .not.toBeInTheDocument();
});

test("show/hide on enter", async () => {
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("button", { name: "Options" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("menu", { includeHidden: true }))
    .toBeVisible();
  await expect
    .element(page.getByRole("menu", { includeHidden: true }))
    .not.toBeInTheDocument();
});

test("show/hide on space", async () => {
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await userEvent.tab();
  await userEvent.keyboard(" ");
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await userEvent.keyboard(" ");
  await expect
    .element(page.getByRole("button", { name: "Options" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("menu", { includeHidden: true }))
    .toBeVisible();
  await expect
    .element(page.getByRole("menu", { includeHidden: true }))
    .not.toBeInTheDocument();
});

test("hide on esc", async () => {
  const button = page.getByRole("button", { name: "Options" });

  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await button.click();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expect
    .element(page.getByRole("menu", { includeHidden: true }))
    .toBeVisible();
  await expect
    .element(page.getByRole("menu", { includeHidden: true }))
    .not.toBeInTheDocument();
});

test("hide on click outside", async () => {
  const button = page.getByRole("button", { name: "Options" });
  const menu = page.getByRole("menu", { includeHidden: true });

  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await button.click();
  await expect.element(page.getByRole("menu")).toHaveFocus();
  // Let Motion finish the enter animation so the menu is visible during exit.
  await expect
    .element(page.getByRole("menuitem", { name: "Report" }))
    .toHaveStyle("opacity: 1");
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect.element(button).not.toHaveFocus();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(document.body).toHaveFocus();
});

test("show/hide with click", async () => {
  const menu = page.getByRole("menu");
  const button = page.getByRole("button", { name: "Options" });
  const item = page.getByRole("menuitem", { name: "Edit" });

  await page.viewport(480, 480);
  await expect.element(menu).not.toBeInTheDocument();
  await button.click();
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveStyle("opacity: 1");
  const menuBox = menu.element().getBoundingClientRect();
  const buttonBox = button.element().getBoundingClientRect();
  expect(menuBox.y).toBeGreaterThan(buttonBox.y);
});

test("keeps the placement attribute right when the menu flips", async () => {
  const button = page.getByRole("button", { name: "Options" });
  const menu = page.getByRole("menu", { includeHidden: true });

  // The margin leaves space for the menu above the button. In the short window,
  // there isn't enough space below it.
  addStyle(".button { margin-top: 300px; }");
  await button.click();
  await expect.element(menu).toHaveAttribute("data-placement", "bottom-start");
  await page.viewport(1280, 400);
  await expect.element(menu).toHaveAttribute("data-placement", "top-start");
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await button.click();
  await expect.element(menu).toHaveAttribute("data-placement", "top-start");
  // An open menu stays on its side while it fits there, so it only goes back
  // below the button when it opens again.
  await page.viewport(1280, 720);
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await button.click();
  await expect.element(menu).toHaveAttribute("data-placement", "bottom-start");
});
