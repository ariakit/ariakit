import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6299
test("enters an RTL composite from the composite element with ArrowLeft", async () => {
  const toolbar = page.getByRole("toolbar", { name: "Text formatting" });

  await userEvent.tab();

  await expect.element(toolbar).toHaveFocus();

  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("button", { name: "Bold" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("button", { name: "Italic" }))
    .toHaveFocus();
});

// Use a fresh render so the toolbar has no active item when focused.
test("enters an RTL composite from the composite element with ArrowRight", async () => {
  const toolbar = page.getByRole("toolbar", { name: "Text formatting" });

  await userEvent.tab();

  await expect.element(toolbar).toHaveFocus();

  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Underline" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Italic" }))
    .toHaveFocus();
});
