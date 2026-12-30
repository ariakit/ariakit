import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectActiveDescendant,
  flushFrames,
} from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/issues/8929
test("keeps the item that the user moves to when the move adds items", async () => {
  await page.getByRole("combobox", { name: "Fruit" }).click();
  await userEvent.keyboard("a");
  await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
  await expect.element(page.getByRole("option")).toHaveLength(4);

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("option")).toHaveLength(8);
  // The new items are observable above, but autoSelect reacts to them in a
  // later effect, so the assertion below could otherwise pass too early.
  await flushFrames();
  await expectActiveDescendant(page.getByRole("option", { name: "Apricot" }));

  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Avocado" }));
});

test("auto-selects the first new item when Enter replaces the items", async () => {
  await page.getByRole("combobox", { name: "Command" }).click();
  await userEvent.keyboard("pro");
  await expectActiveDescendant(page.getByRole("option", { name: "Projects" }));
  await userEvent.keyboard("{Enter}");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Design system" }),
  );
});
