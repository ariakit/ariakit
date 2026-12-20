import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6217
//
// A non-native `Command` (rendered as a div) sets a `data-active` ("pressed")
// state on the Space keydown and clears it on keyup. These tests cover two ways
// the keyup can be short-circuited, both of which must still clear the state so
// the element doesn't stay stuck looking pressed.
test("releasing Space with Meta held clears data-active", async () => {
  const command = page.getByText("Meta release");
  command.element().focus();
  await expect.element(command).toHaveFocus();

  await userEvent.keyboard("{Space>}");
  await expect.element(command).toHaveAttribute("data-active");

  await userEvent.keyboard("{Meta>}");
  await userEvent.keyboard("{/Space}");
  await userEvent.keyboard("{/Meta}");
  await expect.element(command).not.toHaveAttribute("data-active");
});

test("releasing Space clears data-active when the element becomes disabled mid-press", async () => {
  const command = page.getByText("Disable on press");
  command.element().focus();
  await expect.element(command).toHaveFocus();

  await userEvent.keyboard("{Space>}");
  await expect.element(command).toHaveAttribute("aria-disabled", "true");
  await expect.element(command).not.toHaveAttribute("data-active");

  await userEvent.keyboard("{/Space}");
  await expect.element(command).not.toHaveAttribute("data-active");
});

// https://github.com/ariakit/ariakit/issues/6340
//
// A non-native `Command` (rendered as a div) sets a `data-active` ("pressed")
// state on the Space keydown and clears it in its own keyup handler. If focus
// moves away while Space is still held, the keyup is delivered to the new focus
// target, so that handler never runs. Native buttons cancel Space activation
// when they lose focus before the keyup, and the non-native emulation must do
// the same. These tests cover the two legs of that bug: the element staying
// stuck looking pressed after focus leaves, and a keyup bubbling from a focused
// child dispatching a synthetic click on the element even though the press
// never finished on it.

test("data-active is cleared when focus leaves while Space is held", async () => {
  const command = page.getByText("Save");
  command.element().focus();
  await expect.element(command).toHaveFocus();

  await userEvent.keyboard("{Space>}");
  await expect.element(command).toHaveAttribute("data-active");

  // Clicking elsewhere while Space is still held moves focus away, so the keyup
  // lands on the new focus target (the body) and never reaches the command.
  // Losing focus mid-press must cancel the press, like a native button, instead
  // of leaving the element stuck looking pressed.
  await page.getByText("Outside text").click();
  await expect.element(command).not.toHaveFocus();
  await expect.element(command).not.toHaveAttribute("data-active");

  await userEvent.keyboard("{/Space}");
  await expect.element(command).not.toHaveAttribute("data-active");
});

async function checkNestedRelease(moveFocus: "script" | "Tab") {
  // The text of the card includes the label of the nested Pin button.
  const card = page.getByText("Open article", { exact: false });
  const pin = page.getByRole("button", { name: "Pin" });
  card.element().focus();
  await expect.element(card).toHaveFocus();

  await userEvent.keyboard("{Space>}");
  await expect.element(card).toHaveAttribute("data-active");

  // Releasing Space on the child sends a keyup through the card. The card
  // already lost focus and must discard the unfinished press in both cases.
  if (moveFocus === "Tab") {
    await userEvent.tab();
  } else {
    pin.element().focus();
  }
  await expect.element(pin).toHaveFocus();
  await expect.element(card).not.toHaveAttribute("data-active");

  await userEvent.keyboard("{/Space}");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("card clicks: 0, pins: 0");
  await expect.element(card).not.toHaveAttribute("data-active");
}

test("Space keyup bubbling from a child does not click the command", async () => {
  await checkNestedRelease("script");
});

test("tabbing into a child while Space is held cancels the command press", async () => {
  await checkNestedRelease("Tab");
});

test("data-active is cleared when a consumer onKeyUp prevents the default", async () => {
  const command = page.getByText("Bookmark");
  command.element().focus();
  await expect.element(command).toHaveFocus();

  await userEvent.keyboard("{Space>}");
  await expect.element(command).toHaveAttribute("data-active");

  // The example's own onKeyUp calls preventDefault to suppress the click on
  // release. That must only suppress the click, not skip the state clearing,
  // otherwise the element stays stuck looking pressed.
  await userEvent.keyboard("{/Space}");
  await expect.element(command).not.toHaveAttribute("data-active");
});
