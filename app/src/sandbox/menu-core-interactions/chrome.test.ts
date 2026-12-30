import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

function spyOnAlert() {
  return vi.spyOn(window, "alert").mockImplementation(() => {});
}

test("show/hide on click", async () => {
  const menu = page.getByRole("menu");
  const button = page.getByRole("button", { name: "Actions" });

  await expect.element(menu).not.toBeInTheDocument();
  await button.click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveFocus();
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .not.toHaveFocus();
  await button.click();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("show/hide on enter", async () => {
  const menu = page.getByRole("menu");
  const item = page.getByRole("menuitem", { name: "Edit" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).toBeVisible();
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-focus-visible");
  await userEvent.tab({ shift: true });
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).not.toBeInTheDocument();
});

test("show/hide on space", async () => {
  const menu = page.getByRole("menu");
  const item = page.getByRole("menuitem", { name: "Edit" });

  await userEvent.tab();
  await userEvent.keyboard(" ");
  await expect.element(menu).toBeVisible();
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-focus-visible");
  await userEvent.tab({ shift: true });
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard(" ");
  await expect.element(menu).not.toBeInTheDocument();
});

test("show on arrow down", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .toHaveFocus();
});

test("show on arrow up", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Report" }))
    .toHaveFocus();
});

test("hide on escape", async () => {
  const button = page.getByRole("button", { name: "Actions" });
  const menu = page.getByRole("menu");

  for (const trigger of ["click", "{Enter}", " ", "{ArrowDown}", "{ArrowUp}"]) {
    if (trigger === "click") {
      await button.click();
    } else {
      // The menu restores focus before its close finishes.
      await flushFrames();
      await userEvent.keyboard(trigger);
    }
    await expect.element(menu).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(menu).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
  }
});

test("hide on click outside", async () => {
  const button = page.getByRole("button", { name: "Actions" });

  await button.click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(button).not.toHaveFocus();
});

test("hide on click on outside element", async () => {
  const buttonOutside = document.createElement("button");
  buttonOutside.textContent = "Outside";
  document.body.append(buttonOutside);

  await page.getByRole("button", { name: "Actions" }).click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await page.getByText("Outside").click();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(page.getByText("Outside")).toHaveFocus();

  buttonOutside.remove();
});

test("hide on tab", async () => {
  const buttonOutside = document.createElement("button");
  buttonOutside.textContent = "Outside";
  document.body.append(buttonOutside);

  await page.getByRole("button", { name: "Actions" }).click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(page.getByText("Outside")).toHaveFocus();

  buttonOutside.remove();
});

test("tab back to menu button", async () => {
  const button = page.getByRole("button", { name: "Actions" });
  const menu = page.getByRole("menu");

  await button.click();
  await expect.element(menu).toBeVisible();
  await userEvent.tab({ shift: true });
  await expect.element(button).toHaveFocus();
  await expect.element(menu).toBeVisible();
  await userEvent.tab();
  await expect.element(menu).toHaveFocus();
  await expect.element(menu).toBeVisible();
  await userEvent.tab({ shift: true });
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{Enter}");
  await userEvent.tab({ shift: true });
  await userEvent.tab();
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .not.toHaveFocus();
  await expect.element(menu).toBeVisible();
});

test("navigate through items with keyboard", async () => {
  const editItem = page.getByRole("menuitem", { name: "Edit" });
  const reportItem = page.getByRole("menuitem", { name: "Report" });

  await page.getByRole("button", { name: "Actions" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(editItem).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Share" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(reportItem).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(reportItem).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(editItem).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(editItem).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(reportItem).toHaveFocus();
});

test("navigate through items with mouse", async () => {
  const shareItem = page.getByRole("menuitem", { name: "Share" });
  const deleteItem = page.getByRole("menuitem", { name: "Delete" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await shareItem.hover();
  await expect.element(shareItem).toHaveAttribute("data-active-item");
  await expect.element(page.getByRole("menu")).toHaveFocus();
  // The disabled item has pointer-events: none, so the pointer reaches the
  // menu.
  await deleteItem.hover({ force: true });
  await expect.element(shareItem).not.toHaveAttribute("data-active-item");
  await expect.element(deleteItem).not.toHaveAttribute("data-active-item");
  await expect.element(page.getByRole("menu")).toHaveFocus();
});

test("menu item click", async () => {
  const button = page.getByRole("button", { name: "Actions" });

  using alert = spyOnAlert();
  await button.click();
  expect(alert).toHaveBeenCalledTimes(0);
  await page.getByRole("menuitem", { name: "Edit" }).click();
  expect(alert).toHaveBeenCalledTimes(1);
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("menu item enter", async () => {
  using alert = spyOnAlert();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(alert).toHaveBeenCalledTimes(0);
  await userEvent.keyboard("{Enter}");
  expect(alert).toHaveBeenCalledTimes(1);
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Actions" }))
    .toHaveFocus();
});

test("menu item space", async () => {
  using alert = spyOnAlert();
  await userEvent.tab();
  await userEvent.keyboard(" ");
  expect(alert).toHaveBeenCalledTimes(0);
  await userEvent.keyboard(" ");
  expect(alert).toHaveBeenCalledTimes(1);
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Actions" }))
    .toHaveFocus();
});

test("menu item hover enter", async () => {
  const button = page.getByRole("button", { name: "Actions" });

  using alert = spyOnAlert();
  await button.click();
  expect(alert).toHaveBeenCalledTimes(0);
  await userEvent.keyboard("{Enter}");
  expect(alert).toHaveBeenCalledTimes(0);
  await page.getByRole("menuitem", { name: "Edit" }).hover();
  await userEvent.keyboard("{Enter}");
  expect(alert).toHaveBeenCalledTimes(1);
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("menu item hover space", async () => {
  const button = page.getByRole("button", { name: "Actions" });

  using alert = spyOnAlert();
  await button.click();
  expect(alert).toHaveBeenCalledTimes(0);
  await userEvent.keyboard(" ");
  expect(alert).toHaveBeenCalledTimes(0);
  await page.getByRole("menuitem", { name: "Edit" }).hover();
  await userEvent.keyboard(" ");
  expect(alert).toHaveBeenCalledTimes(1);
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("typeahead", async () => {
  await page.getByRole("button", { name: "Actions" }).click();
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .not.toHaveFocus();
  await userEvent.keyboard("d");
  await expect.element(page.getByRole("menu")).toHaveFocus();
  await userEvent.keyboard("re");
  await expect
    .element(page.getByRole("menuitem", { name: "Report" }))
    .toHaveFocus();
});

test("https://github.com/ariakit/ariakit/issues/3342", async () => {
  const button = page.getByRole("button", { name: "Actions" });
  await button.click();
  const nextSibling = button.element().nextElementSibling;
  expect(nextSibling).toBe(page.getByRole("menu").element()?.parentElement);
});
