import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const grids = ["Vertical contacts", "Horizontal contacts", "Both contacts"];

// https://github.com/ariakit/ariakit/issues/7894
test("Left and Right move the text cursor before leaving the field", async () => {
  for (const grid of grids) {
    const fields = page.getByRole("grid", { name: grid });
    const firstName = fields.getByRole("textbox", {
      name: "First contact name",
    });
    const firstNotes = fields.getByRole("textbox", {
      name: "First contact notes",
    });

    await firstName.click();
    await userEvent.keyboard("ab");
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(firstName).toHaveFocus();
    await expect.element(firstName).toHaveProperty("selectionStart", 1);

    await userEvent.keyboard("{ArrowRight}");
    await expect.element(firstName).toHaveFocus();
    await expect.element(firstName).toHaveProperty("selectionStart", 2);

    await userEvent.keyboard("{ArrowRight}");
    await expect.element(firstNotes).toHaveFocus();

    await userEvent.keyboard("cd");
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(firstNotes).toHaveFocus();
    await expect.element(firstNotes).toHaveProperty("selectionStart", 1);

    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(firstNotes).toHaveFocus();
    await expect.element(firstNotes).toHaveProperty("selectionStart", 0);

    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(firstName).toHaveFocus();
  }
});

// https://github.com/ariakit/ariakit/issues/7894
test("Up and Down move the text cursor before leaving the field", async () => {
  for (const grid of grids) {
    const fields = page.getByRole("grid", { name: grid });
    const firstNotes = fields.getByRole("textbox", {
      name: "First contact notes",
    });
    const secondNotes = fields.getByRole("textbox", {
      name: "Second contact notes",
    });

    await firstNotes.click();
    await userEvent.keyboard("ab{Enter}cd");
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(firstNotes).toHaveFocus();
    await expect.element(firstNotes).toHaveProperty("selectionStart", 2);

    await userEvent.keyboard("{ArrowDown}");
    await expect.element(firstNotes).toHaveFocus();
    await expect.element(firstNotes).toHaveProperty("selectionStart", 5);

    await userEvent.keyboard("{ArrowDown}");
    await expect.element(secondNotes).toHaveFocus();

    // An empty first line makes Up land on the start of the text in every
    // engine, so the next Up starts at the text boundary.
    await userEvent.keyboard("{Enter}gh");
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(secondNotes).toHaveFocus();
    await expect.element(secondNotes).toHaveProperty("selectionStart", 0);

    await userEvent.keyboard("{ArrowUp}");
    await expect.element(firstNotes).toHaveFocus();
  }
});
