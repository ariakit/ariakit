import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3972224343
test("keeps the hovered suggestion active with optional hover props", async () => {
  const input = page.getByRole("combobox", { name: "Assignee" });
  await input.click();
  const option = page.getByRole("option", { name: "Bob" });
  option.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await option.hover();
  // On this long sandbox, hover() can scroll the option into view, and the
  // scroll event arrives on a later frame. It resets Ariakit's mouse-movement
  // tracker, which would make the option ignore the moves below, so let it fire
  // first.
  await flushFrames();
  const optionBox = option.element().getBoundingClientRect();
  const inputBox = input.element().getBoundingClientRect();
  // Move within the option at fixed coordinates to avoid scrolling. The tracker
  // records the movement, so the option stays active until the pointer leaves.
  await userEvent.pointer({
    coords: { x: optionBox.x + 4, y: optionBox.y + 4 },
  });
  const optionId = option.element().getAttribute("id");
  expect(optionId).toBeTruthy();
  await expect
    .element(input)
    .toHaveAttribute("aria-activedescendant", optionId ?? "");
  await userEvent.pointer({
    coords: {
      x: inputBox.x + inputBox.width / 2,
      y: inputBox.y + inputBox.height / 2,
    },
  });
  input.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Bob");
  // The combobox-item-highlight list stays open in this sandbox, so the query
  // names the list that closes.
  await expect
    .element(page.getByRole("listbox", { name: "Assignee" }))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7875
test("clears the option highlight when focus leaves the combobox", async () => {
  const card = page.getByRole("article", { name: "Open suggestions" });
  const input = card.getByRole("combobox", { name: "Snack" });
  const option = card.getByRole("option", { name: "Cashews" });
  {
    const node = card.element();
    node.scrollIntoView({ block: "center" });
  }
  // The scroll event arrives on a later frame and resets Ariakit's
  // mouse-movement tracker, which would make the option ignore the hover below,
  // so let it fire first.
  await flushFrames();
  const restingBackground = getComputedStyle(
    card.getByRole("option", { name: "Almonds" }).element(),
  ).backgroundColor;
  // The list is held open, so Cashews is the active option before focus enters
  // the combobox.
  await expect.element(option).toHaveAttribute("data-active-item", "true");
  await expect
    .poll(() =>
      getComputedStyle(option.element()).getPropertyValue("background-color"),
    )
    .toBe(restingBackground);
  // A click clears the default active option. The hover then gives the option
  // the pointer highlight instead of the keyboard focus style.
  await input.click();
  await option.hover();
  await expect.element(option).toHaveAttribute("data-focus", "true");
  await expect.element(option).not.toHaveAttribute("data-focus-visible");
  await expect
    .poll(() =>
      getComputedStyle(option.element()).getPropertyValue("background-color"),
    )
    .not.toBe(restingBackground);
  input.element().focus();
  await userEvent.tab();
  await expect.element(input).not.toHaveFocus();
  await expect.element(option).not.toHaveAttribute("data-focus");
  await expect.element(option).toHaveAttribute("data-active-item", "true");
  await expect
    .poll(() =>
      getComputedStyle(option.element()).getPropertyValue("background-color"),
    )
    .toBe(restingBackground);
});
