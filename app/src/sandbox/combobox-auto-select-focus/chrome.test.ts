import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectActiveDescendant,
  flushFrames,
} from "#app/test-utils/browser.ts";

test("not call the onFocus callback on every key pressed", async () => {
  const combobox = page.getByRole("combobox", { name: "Your favorite fruit" });
  await combobox.click();
  await userEvent.keyboard("Applee");
  await expect
    .element(page.getByText(/^Number of onFocus calls: 1(?!\d)/))
    .toBeVisible();
  await userEvent.keyboard("e");
  await expect
    .element(page.getByText(/^Number of onFocus calls: 1(?!\d)/))
    .toBeVisible();
  await userEvent.keyboard("e");
  await expect
    .element(page.getByText(/^Number of onFocus calls: 1(?!\d)/))
    .toBeVisible();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(combobox).not.toHaveFocus();
  await combobox.click();
  await expect
    .element(page.getByText(/^Number of onFocus calls: 2(?!\d)/))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8928
test("activate the first item when the input of an open list gets focus", async () => {
  const combobox = page.getByRole("combobox", { name: "Quick actions" });
  await page.getByRole("combobox", { name: "Your favorite fruit" }).click();
  await userEvent.keyboard("{Escape}");
  await userEvent.tab();
  await expect.element(combobox).toHaveFocus();
  await expectActiveDescendant(page.getByRole("option", { name: "New file" }));
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("Last action: New file")).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8928
test("keep the hovered item active when hover moves focus to the input", async () => {
  const option = page.getByRole("option", { name: "Share link" });
  await option.hover();
  await expect
    .element(page.getByRole("combobox", { name: "Quick actions" }))
    .toHaveFocus();
  // Auto select runs in an effect after the focus event, so the assertion below
  // could otherwise pass before it takes the active state from the item.
  await flushFrames();
  await expectActiveDescendant(option);
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("Last action: Share link")).toBeVisible();
});
