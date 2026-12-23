import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

test("open/hide menu", async () => {
  const button = page.getByRole("button", { name: "Actions" });
  const dialog = page.getByRole("dialog", { name: "Actions" });

  await button.click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("combobox", { name: "Search actions..." }))
    .toHaveFocus();
  await button.click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("open/hide menu with keyboard", async () => {
  const dialog = page.getByRole("dialog", { name: "Actions" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("combobox", { name: "Search actions..." }))
    .toHaveFocus();
  await expectActiveDescendant(page.getByRole("option", { name: "Ask AI" }));
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Actions" }))
    .toHaveFocus();
});

test("filter actions", async () => {
  const defaultCheckedOption = page.getByRole("option", {
    name: "Default checked",
  });
  const deleteOption = page.getByRole("option", { name: "Delete" });

  await page.getByRole("button", { name: "Actions" }).click();
  await userEvent.keyboard("de");
  await expectActiveDescendant(defaultCheckedOption);
  await expect
    .element(defaultCheckedOption)
    .toHaveAttribute("data-active-item", "true");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Default background checked" }),
  );
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(deleteOption);
  await expect
    .element(deleteOption)
    .toHaveAttribute("data-active-item", "true");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Code not checked" }),
  );
});

test("reset filter on hide", async () => {
  const button = page.getByRole("button", { name: "Actions" });
  const combobox = page.getByRole("combobox", { name: "Search actions..." });

  await button.click();
  await userEvent.keyboard("a");
  await expect.element(combobox).toHaveValue("a");
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect
    .element(page.getByRole("dialog", { name: "Actions" }))
    .not.toBeInTheDocument();
  await expect.element(button).not.toHaveFocus();
  await button.click();
  await expect.element(combobox).toHaveValue("");
});

test("open/hide with search submenu", async () => {
  const button = page.getByRole("button", { name: "Actions" });
  const turnIntoPageInDialog = page.getByRole("dialog", {
    name: "Turn into page in",
  });
  const searchActionsCombobox = page.getByRole("combobox", {
    name: "Search actions...",
  });
  const privatePagesOption = page.getByRole("option", {
    name: "Private pages",
  });

  await button.click();
  const option = page.getByRole("option", { name: "Turn into page in" });
  await option.hover();
  await expectActiveDescendant(option);
  await expect.element(option).toHaveAttribute("aria-expanded", "false");
  await expect.element(turnIntoPageInDialog).not.toBeInTheDocument();
  await expect.element(turnIntoPageInDialog).toBeVisible();
  // Testing blurOnHoverEnd={false}
  await userEvent.pointer({ coords: { x: 8, y: 8 } });
  await expectActiveDescendant(option);
  await expect.element(option).toHaveAttribute("aria-expanded", "true");
  await expect.element(searchActionsCombobox).toHaveFocus();
  await expect.element(turnIntoPageInDialog).toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("combobox", { name: "Search pages to add in..." }))
    .toHaveFocus();
  await expectActiveDescendant(privatePagesOption);
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(turnIntoPageInDialog).not.toBeInTheDocument();
  await expectActiveDescendant(option);
  await expect.element(option).toHaveAttribute("aria-expanded", "false");
  await expect.element(searchActionsCombobox).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("combobox", { name: "Search pages to add in..." }))
    .toHaveFocus();
  await expectActiveDescendant(privatePagesOption);
  await userEvent.keyboard("{ArrowUp}");
  await page.getByRole("option", { name: "Yearly Goals" }).hover();
  await userEvent.keyboard("{ArrowDown}");
  await privatePagesOption.hover();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expect
    .element(page.getByRole("dialog", { name: "Actions" }))
    .not.toBeInTheDocument();
  await expect.element(turnIntoPageInDialog).not.toBeInTheDocument();
});

test("tab in/out search menu", async () => {
  const turnIntoPageInOption = page.getByRole("option", {
    name: "Turn into page in",
  });
  const privatePagesOption = page.getByRole("option", {
    name: "Private pages",
  });

  await page.getByRole("button", { name: "Actions" }).click();
  await turnIntoPageInOption.click();
  await userEvent.tab();
  await expect
    .element(page.getByRole("combobox", { name: "Search pages to add in..." }))
    .toHaveFocus();
  expect(
    document.activeElement?.getAttribute("aria-activedescendant"),
  ).not.toBe(privatePagesOption.element().id);
  await userEvent.tab({ shift: true });
  await expectActiveDescendant(turnIntoPageInOption);
  await expect
    .element(page.getByRole("combobox", { name: "Search actions..." }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("dialog", { name: "Turn into page in" }))
    .toBeVisible();
  await userEvent.tab();
  await expect
    .element(page.getByRole("combobox", { name: "Search pages to add in..." }))
    .toHaveFocus();
  expect(
    document.activeElement?.getAttribute("aria-activedescendant"),
  ).not.toBe(privatePagesOption.element().id);
});

test("set block type", async () => {
  const radio = page.getByRole("menuitemradio", { name: "Text" });
  const dialog = page.getByRole("dialog", { name: "Actions" });
  const button = page.getByRole("button", { name: "Actions" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expectActiveDescendant(page.getByRole("option", { name: "Ask AI" }));
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Turn into" }));
  await userEvent.keyboard("{Enter}");
  await expect.element(radio).toHaveFocus();
  await expect.element(radio).toHaveAttribute("aria-checked", "true");
  await userEvent.keyboard("cc");
  await expect
    .element(page.getByRole("menuitemradio", { name: "Callout" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(page.getByText("Callout")).toBeInTheDocument();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expectActiveDescendant(page.getByRole("option", { name: "Ask AI" }));
  await userEvent.keyboard("Turn into");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Text not checked" }),
  );
  await expect
    .element(page.getByRole("option", { name: "Callout checked" }))
    .toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(page.getByText("Text")).toBeInTheDocument();
});
