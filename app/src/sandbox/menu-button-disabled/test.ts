import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// The same setup as the disabled menu buttons below, so their assertions fail
// if hovering ever stops opening a menu at all. The poll is what establishes
// that a menu needs more than `hover`'s own settle to appear.
test("enabled menu button opens its menu on hover", async () => {
  await page.getByRole("button", { name: "Hover enabled" }).hover();
  await expect
    .element(page.getByRole("menu", { name: "Hover enabled" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7115
test("disabled menu button does not open its menu on hover", async () => {
  await page.getByRole("button", { name: "Hover MenuButton props" }).hover();
  // These providers use `timeout={0}`, so a menu that opens does so as soon as
  // its portal mounts, which is the wait the test above measures. Cross it to
  // give the assertion below a chance to fail.
  await flushFrames();
  await expect
    .element(page.getByRole("menu", { name: "Hover MenuButton props" }))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7115
test("disabled rendered button does not open its menu on hover", async () => {
  await page.getByRole("button", { name: "Hover render props" }).hover();
  // Same portal-mount wait as the test above.
  await flushFrames();
  await expect
    .element(page.getByRole("menu", { name: "Hover render props" }))
    .not.toBeInTheDocument();
});

test("public hook keeps the false default when the option is an own undefined value", async () => {
  await page.getByRole("button", { name: "Hover hook undefined" }).hover();
  // Same portal-mount wait as the tests above.
  await flushFrames();
  await expect
    .element(page.getByRole("menu", { name: "Hover hook undefined" }))
    .not.toBeInTheDocument();
});

test("disabled menu button opens its menu on hover when the consumer opts in", async () => {
  await page.getByRole("button", { name: "Hover opted in" }).hover();
  await expect
    .element(page.getByRole("menu", { name: "Hover opted in" }))
    .toBeVisible();
});

test("opting in does not open the menu on hover for a truly disabled button", async () => {
  const button = page.getByRole("button", {
    name: "Hover opted in truly disabled",
  });

  // Opting back in must not override the rule that keeps a truly disabled
  // trigger's popup away from pointer users, so this button restores pointer
  // events to let the mouse move actually reach it.
  await expect.element(button).toHaveStyle("pointer-events: auto");
  await button.hover();
  // Same portal-mount wait as the tests above.
  await flushFrames();
  await expect
    .element(page.getByRole("menu", { name: "Hover opted in truly disabled" }))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/4133
test("disabled menu button with render remains accessible", async () => {
  const menuButton = page.getByRole("button", { name: "MenuButton props" });

  await expect.element(menuButton).toHaveAttribute("aria-disabled", "true");
  await expect.element(menuButton).not.toHaveAttribute("disabled");

  menuButton.element().focus();
  await expect.element(menuButton).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menu", { name: "MenuButton props" }))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/4133
test("disabled rendered button does not open menu with arrow keys", async () => {
  const menuButton = page.getByRole("button", { name: "Render props" });

  await expect.element(menuButton).toHaveAttribute("aria-disabled", "true");
  await expect.element(menuButton).not.toHaveAttribute("disabled");

  menuButton.element().focus();
  await expect.element(menuButton).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menu", { name: "Render props" }))
    .not.toBeInTheDocument();
});
