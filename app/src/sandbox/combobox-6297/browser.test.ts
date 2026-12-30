import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

const shortcuts = [
  { name: "Ctrl+C", keys: "{Control>}c{/Control}" },
  { name: "Meta+C", keys: "{Meta>}c{/Meta}" },
];

for (const { name, keys } of shortcuts) {
  // https://github.com/ariakit/ariakit/issues/6297
  testClipboard(
    `${name} on a focused item does not commit inline autocomplete`,
    async () => {
      const combobox = page.getByRole("combobox", { name: "Fruit" });
      const apple = page.getByRole("option", { name: "Apple" });
      const status = page.getByRole("status");

      await combobox.click();
      await userEvent.keyboard("b");
      await expect.element(status).toHaveTextContent("b");

      await userEvent.keyboard("{ArrowDown}");
      await expect.element(apple).toHaveFocus();
      await expect.element(combobox).toHaveValue("Apple");

      await userEvent.keyboard(keys);
      await expect.element(apple).toHaveFocus();
      await expect.element(status).toHaveTextContent("b");
    },
  );
}

// https://github.com/ariakit/ariakit/issues/6297
testClipboard(
  "paste shortcut on a focused item moves focus to the input",
  async ({ clipboard }) => {
    const combobox = page.getByRole("combobox", { name: "Fruit" });
    const apple = page.getByRole("option", { name: "Apple" });

    await combobox.click();
    await clipboard.writeText("Dragonfruit");
    await userEvent.keyboard("b{ArrowDown}");
    await expect.element(apple).toHaveFocus();

    await userEvent.paste();
    await expect.element(combobox).toHaveFocus();
  },
);
