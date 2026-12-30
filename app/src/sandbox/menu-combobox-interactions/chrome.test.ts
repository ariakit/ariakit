import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectActiveDescendant,
  flushFrames,
} from "#app/test-utils/browser.ts";

const cases = [
  ["Provider Add block", "Search provider blocks"],
  ["Store Add block", "Search store blocks"],
] as const;

describe.each(cases)("%s", (buttonLabel, searchLabel) => {
  test("show/hide on click", async () => {
    const dialog = page.getByRole("dialog", { name: buttonLabel });

    const button = page.getByRole("button", { name: buttonLabel });
    await expect.element(dialog).not.toBeInTheDocument();
    await button.click();
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).not.toHaveFocus();
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveFocus();
    expect(
      document.activeElement?.getAttribute("aria-activedescendant"),
    ).not.toBe(page.getByRole("option", { name: "Paragraph" }).element().id);
    await button.click();
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
  });

  test("show/hide on enter", async () => {
    const dialog = page.getByRole("dialog", { name: buttonLabel });

    const button = page.getByRole("button", { name: buttonLabel });
    button.element().focus();
    await expect.element(dialog).not.toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).not.toHaveFocus();
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveFocus();
    await expectActiveDescendant(
      page.getByRole("option", { name: "Paragraph" }),
    );
    await userEvent.tab({ shift: true });
    await expect.element(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
  });

  test("show/hide on space", async () => {
    const dialog = page.getByRole("dialog", { name: buttonLabel });

    const button = page.getByRole("button", { name: buttonLabel });
    button.element().focus();
    await userEvent.keyboard(" ");
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).not.toHaveFocus();
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveFocus();
    await expectActiveDescendant(
      page.getByRole("option", { name: "Paragraph" }),
    );
    await userEvent.tab({ shift: true });
    await expect.element(button).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
  });

  test("show on arrow down", async () => {
    const dialog = page.getByRole("dialog", { name: buttonLabel });

    const button = page.getByRole("button", { name: buttonLabel });
    button.element().focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).not.toHaveFocus();
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveFocus();
    await expectActiveDescendant(
      page.getByRole("option", { name: "Paragraph" }),
    );
  });

  test("show on arrow up", async () => {
    const dialog = page.getByRole("dialog", { name: buttonLabel });

    const button = page.getByRole("button", { name: buttonLabel });
    button.element().focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).not.toHaveFocus();
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveFocus();
    await expectActiveDescendant(
      page.getByRole("option", { name: "Tag Cloud" }),
    );
  });

  test("type on combobox", async () => {
    const classicOption = page.getByRole("option", { name: "Classic" });
    const codeOption = page.getByRole("option", { name: "Code" });
    const combobox = page.getByRole("combobox", { name: searchLabel });

    const button = page.getByRole("button", { name: buttonLabel });
    await button.click();
    await userEvent.keyboard("c");
    await expectActiveDescendant(classicOption);
    await userEvent.keyboard("o");
    await expect.element(classicOption).not.toBeInTheDocument();
    await expectActiveDescendant(codeOption);
    await userEvent.keyboard("ver");
    await expect.element(combobox).toHaveValue("cover");
    await expect.element(codeOption).not.toBeInTheDocument();
    await expectActiveDescendant(page.getByRole("option", { name: "Cover" }));
    await userEvent.keyboard("{Escape}");
    await expect.element(button).toHaveFocus();
    await button.click();
    await expect.element(combobox).toHaveValue("");
  });

  test("backspace on combobox", async () => {
    const paragraphOption = page.getByRole("option", { name: "Paragraph" });
    const galleryOption = page.getByRole("option", { name: "Gallery" });
    const combobox = page.getByRole("combobox", { name: searchLabel });

    const button = page.getByRole("button", { name: buttonLabel });
    button.element().focus();
    await userEvent.keyboard("{Enter}");
    await expectActiveDescendant(paragraphOption);
    await userEvent.keyboard("g");
    await expectActiveDescendant(galleryOption);
    await userEvent.keyboard("r");
    await expectActiveDescendant(page.getByRole("option", { name: "Group" }));
    await userEvent.keyboard("{Backspace}");
    await expect.element(combobox).toHaveValue("g");
    await expectActiveDescendant(galleryOption);
    await userEvent.keyboard("{Backspace}");
    await expect.element(combobox).toHaveValue("");
    await expectActiveDescendant(paragraphOption);
  });

  test("move through items with keyboard", async () => {
    const paragraphOption = page.getByRole("option", { name: "Paragraph" });

    const button = page.getByRole("button", { name: buttonLabel });
    button.element().focus();
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(paragraphOption);
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(page.getByRole("option", { name: "Heading" }));
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(page.getByRole("option", { name: "List" }));
    await userEvent.keyboard("se");
    await expectActiveDescendant(
      page.getByRole("option", { name: "Separator" }),
    );
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(page.getByRole("option", { name: "Search" }));
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(page.getByRole("option", { name: "Verse" }));
    await userEvent.keyboard("{Escape}");
    await expect.element(button).toHaveFocus();
    await expect
      .element(page.getByRole("dialog", { name: buttonLabel }))
      .not.toBeInTheDocument();
    // The list resets in a deferred update after the menu hides. The menu would
    // focus the first of the old results if it opened again before that.
    await expect
      .element(
        page
          .getByRole("dialog", { name: buttonLabel, includeHidden: true })
          .getByRole("option", { name: "Paragraph", includeHidden: true }),
      )
      .toBeInTheDocument();
    // The menu hides again two frames after Escape if it's open by then, and no
    // state tracks that pending hide.
    await flushFrames();
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(paragraphOption);
  });

  test("move through items with mouse and keyboard", async () => {
    const paragraphOption = page.getByRole("option", { name: "Paragraph" });
    const listOption = page.getByRole("option", { name: "List" });
    const combobox = page.getByRole("combobox", { name: searchLabel });
    const classicOption = page.getByRole("option", { name: "Classic" });
    const quoteOption = page.getByRole("option", { name: "Quote" });

    const button = page.getByRole("button", { name: buttonLabel });
    await button.click();
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(paragraphOption);
    await expect.element(paragraphOption).toHaveAttribute("data-focus-visible");
    await listOption.hover();
    await expect.element(combobox).toHaveFocus();
    await expectActiveDescendant(listOption);
    await expect.element(listOption).not.toHaveAttribute("data-focus-visible");
    await classicOption.hover();
    await expect.element(combobox).toHaveFocus();
    await expectActiveDescendant(classicOption);
    await expect
      .element(classicOption)
      .not.toHaveAttribute("data-focus-visible");
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(combobox).toHaveFocus();
    await expectActiveDescendant(quoteOption);
    await expect.element(quoteOption).toHaveAttribute("data-focus-visible");
  });
});
