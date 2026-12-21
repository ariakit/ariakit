import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

// https://github.com/ariakit/ariakit/issues/6297
testClipboard(
  "paste shortcut on a focused item pastes into the input",
  async ({ clipboard }) => {
    const combobox = page.getByRole("combobox", { name: "Fruit" });
    const apple = page.getByRole("option", { name: "Apple" });

    await combobox.click();
    await userEvent.keyboard("b");
    await clipboard.writeText("Dragonfruit");
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(apple).toHaveFocus();

    await userEvent.paste();
    await expect.element(combobox).toHaveFocus();
    await expect
      .element(page.getByRole("status"))
      .toMatchTextContent("Dragonfruit");
  },
);
