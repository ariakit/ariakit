import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

function getMenu(label: string) {
  return {
    button: page.getByRole("button", { name: label }),
    itemCount: page.getByRole("status", { name: `${label} items` }),
  };
}

// https://github.com/ariakit/ariakit/issues/3214
test("registers the items of a menu only while it's open", async () => {
  const { button, itemCount } = getMenu("Closed menu");
  await expect.element(itemCount).toHaveTextContent("0");
  await button.click();
  await expect.element(itemCount).toHaveTextContent("2");
  await userEvent.keyboard("{Escape}");
  await expect.element(itemCount).toHaveTextContent("0");
});

// https://github.com/ariakit/ariakit/issues/3214
test("registers the items of a closed menu that is shown with hidden={false}", async () => {
  const { button, itemCount } = getMenu("Shown menu");
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect.element(itemCount).toHaveTextContent("2");
});

// https://github.com/ariakit/ariakit/issues/3214
test("doesn't register the items of an open menu with the hidden prop", async () => {
  const { button, itemCount } = getMenu("Hidden menu");
  await button.click();
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  // Items register after the menu opens, and no state shows that they didn't.
  await flushFrames();
  await expect.element(itemCount).toHaveTextContent("0");
});
