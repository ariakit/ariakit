import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

async function hoverOutside() {
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
}

test("open dialog with click and hide with esc", async () => {
  const commandMenuDialog = page.getByRole("dialog", { name: "Command Menu" });
  const button = page.getByRole("button", { name: "Open Command Menu" });

  await expect.element(commandMenuDialog).not.toBeInTheDocument();
  await button.click();
  await expect.element(commandMenuDialog).toBeVisible();
  await expect
    .element(
      page.getByRole("combobox", { name: "Search for apps and commands..." }),
    )
    .toHaveFocus();
  await expectActiveDescendant(
    page.getByRole("option", { name: "Search Contacts" }),
  );
  await expect
    .element(page.getByRole("group", { name: "Suggestions" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8928
test("run the first command with enter right after opening", async () => {
  const button = page.getByRole("button", { name: "Open Command Menu" });
  await button.click();
  await expectActiveDescendant(
    page.getByRole("option", { name: "Search Contacts" }),
  );
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8928
test("run the first command each time a mounted menu opens", async () => {
  const button = page.getByRole("button", { name: "Open Settings" });
  const dialog = page.getByRole("dialog", { name: "Settings" });
  const option = page.getByRole("option", { name: "Appearance" });
  await button.click();
  await expectActiveDescendant(option);
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
  await button.click();
  await expectActiveDescendant(option);
});

test("open dialog with click and hide by clicking outside", async () => {
  const disclosure = page.getByRole("button", { name: "Open Command Menu" });
  const dialog = page.getByRole("dialog", { name: "Command Menu" });
  await disclosure.click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(
      page.getByRole("combobox", { name: "Search for apps and commands..." }),
    )
    .toHaveFocus();

  // Pressing the backdrop blurs the input. The controlled dialog closes on
  // release and restores focus to the disclosure.
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft>]" });
  await expect.element(document.body).toHaveFocus();
  await expect.element(disclosure).not.toHaveFocus();
  await expect.element(dialog).toBeVisible();
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("open dialog with enter and hide by pressing enter on esc button", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("dialog", { name: "Command Menu" }))
    .toBeVisible();
  await expect
    .element(
      page.getByRole("combobox", { name: "Search for apps and commands..." }),
    )
    .toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Esc" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
});

test("navigate through items with keyboard", async () => {
  const searchContactsOption = page.getByRole("option", {
    name: "Search Contacts",
  });

  await page.getByRole("button", { name: "Open Command Menu" }).click();
  await expectActiveDescendant(searchContactsOption);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Improve Writing" }),
  );
  await userEvent.keyboard("{ArrowUp}");
  await userEvent.keyboard("{ArrowUp}");
  await userEvent.keyboard("{ArrowUp}");
  await expectActiveDescendant(searchContactsOption);
  await expect.element(page.getByRole("combobox")).toHaveFocus();
});

test("navigate through items with mouse", async () => {
  const myScheduleOption = page.getByRole("option", { name: "My Schedule" });

  await page.getByRole("button", { name: "Open Command Menu" }).click();
  await expectActiveDescendant(
    page.getByRole("option", { name: "Search Contacts" }),
  );
  await myScheduleOption.hover();
  await expectActiveDescendant(myScheduleOption);
  await expect.element(page.getByRole("combobox")).toHaveFocus();
  await hoverOutside();
  await expectActiveDescendant(myScheduleOption);
  await page.getByRole("combobox").click();
  await expectActiveDescendant(myScheduleOption);
});

test("search", async () => {
  await page.getByRole("button", { name: "Open Command Menu" }).click();
  await userEvent.keyboard("se");
  await expect
    .element(page.getByRole("group", { name: "Results" }))
    .toBeVisible();
  await expectActiveDescendant(
    page.getByRole("option", { name: "Search AI Commands" }),
  );
  await userEvent.keyboard("l");
  await expect.element(page.getByRole("option")).toHaveLength(2);
  await expectActiveDescendant(
    page.getByRole("option", { name: "Fix Spelling and Grammar" }),
  );
  await userEvent.keyboard("ec");
  await expect.element(page.getByRole("option")).toHaveLength(0);
  await expect.element(page.getByText("No results found")).toBeVisible();
  await userEvent.keyboard(
    "{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}",
  );
  await expectActiveDescendant(
    page.getByRole("option", { name: "Search Contacts" }),
  );
});
