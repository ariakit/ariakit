import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const dialog = page.getByRole("dialog");
const input = page.getByRole("combobox");
const russian = page.getByRole("option", { name: "Russian" });
const german = page.getByRole("option", { name: "German" });

test("open/close select with the mouse", async () => {
  await expect.element(dialog).not.toBeInTheDocument();
  await page.getByRole("combobox", { name: "Language" }).click();
  await expect.element(dialog).toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Search languages" }))
    .toHaveFocus();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toMatchTextContent("Select a language");
});

test("open/close select with the keyboard", async () => {
  await expect.element(dialog).not.toBeInTheDocument();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Search languages" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toMatchTextContent("Select a language");
});

test("select an option with the mouse", async () => {
  await input.click();
  await expect.element(dialog).toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Search languages" }))
    .toHaveFocus();
  await page.getByRole("option", { name: "Thai" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toMatchTextContent("Thai");
});

test("select an option with the keyboard", async () => {
  await userEvent.tab();
  await userEvent.keyboard(" ");
  await expect.element(dialog).toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Search languages" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toMatchTextContent("Spanish");
});

test("search and select", async () => {
  await input.click();
  await expect
    .element(page.getByRole("combobox", { name: "Search languages" }))
    .toHaveFocus();
  await userEvent.keyboard("po");
  await expectActiveDescendant(page.getByRole("option", { name: "Polish" }));
  await expect
    .element(page.getByRole("option", { name: "Polish" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Portuguese" }),
  );
  await expect
    .element(page.getByRole("option", { name: "Polish" }))
    .not.toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("option", { name: "Portuguese" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toMatchTextContent("Portuguese");
});

test("search and select, then search again", async () => {
  await input.click();
  await expect
    .element(page.getByRole("combobox", { name: "Search languages" }))
    .toHaveFocus();
  await userEvent.keyboard("ru");
  await expectActiveDescendant(russian);
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("combobox", { name: "Language" }))
    .toMatchTextContent("Russian");
  await input.click();
  await expectActiveDescendant(russian);
  await expect.element(russian).toHaveAttribute("data-active-item");
  await userEvent.keyboard("chi");
  await expectActiveDescendant(page.getByRole("option", { name: "Chinese" }));
  await expect
    .element(page.getByRole("option", { name: "Chinese" }))
    .toHaveAttribute("data-active-item");
  await expect.element(russian).not.toHaveAttribute("data-active-item");
  await expect.element(russian).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Backspace}{Backspace}{Backspace}");
  await expect.element(input).toHaveValue("");
  // Filtering runs in a transition. Let the list reset before pressing
  // Backspace again on the empty input.
  const english = page.getByRole("option", { name: "English" });
  await expectActiveDescendant(english);
  await userEvent.keyboard("{Backspace}");
  await expectActiveDescendant(english);
  await expect.element(english).toHaveAttribute("data-active-item");
  await expect.element(russian).toHaveAttribute("aria-selected", "true");
});

test("hover over option", async () => {
  await input.click();
  await german.hover();
  await expect.element(input).toHaveFocus();
  await expectActiveDescendant(german);
  await expect.element(german).toHaveAttribute("data-active-item");
  await userEvent.pointer({ coords: { x: 8, y: 8 } });
  await expectActiveDescendant(german);
  await expect.element(german).toHaveAttribute("data-active-item");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Spanish" }));
  await expect
    .element(page.getByRole("option", { name: "Spanish" }))
    .toHaveAttribute("data-active-item");
});
