import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

const virtualFocusWarning =
  "A composite widget with `virtualFocus` enabled requires a focusable " +
  "composite element. Set the `focusable` prop to `true` or the " +
  "`virtualFocus` option to `false`.";

// https://github.com/ariakit/ariakit/issues/4767
test("does not redirect focus to a non-focusable virtual focus owner", async () => {
  using consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const primary = page.getByRole("option", { name: "Primary" });
  await primary.click();
  await expect.element(primary).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  const social = page.getByRole("option", { name: "Social" });
  await expect.element(social).toHaveFocus();
  await expect.element(social).toHaveAttribute("data-focus-visible", "true");

  await userEvent.keyboard("{ArrowDown}");
  const updates = page.getByRole("option", { name: "Updates" });
  await expect.element(updates).toHaveFocus();
  await expect.element(updates).toHaveAttribute("data-focus-visible", "true");
  await expect.element(primary).not.toHaveAttribute("data-focus-visible");
  await expect.element(social).not.toHaveAttribute("data-focus-visible");
  expect(consoleWarn).toHaveBeenCalledTimes(1);
  expect(consoleWarn).toHaveBeenCalledWith(virtualFocusWarning);
});

// https://github.com/ariakit/ariakit/issues/7364
// https://github.com/ariakit/ariakit/pull/7376#discussion_r3902850820
test("moves to an accessible disabled item inherited through composition", async () => {
  await page.getByRole("option", { name: "Inherited one" }).click();
  await expect
    .element(page.getByRole("option", { name: "Inherited one" }))
    .toHaveFocus();

  const accessibleDisabledItem = page.getByRole("option", {
    name: "Inherited two",
  });
  await expect
    .element(accessibleDisabledItem)
    .toHaveAttribute("aria-disabled", "true");
  await expect.element(accessibleDisabledItem).not.toHaveAttribute("disabled");
  await expect
    .element(accessibleDisabledItem)
    .toHaveAttribute("data-truly-disabled", "false");

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(accessibleDisabledItem).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7384
// https://github.com/ariakit/ariakit/pull/7376#discussion_r3902850820
test("moves to an accessible disabled item resolved below it", async () => {
  await page.getByRole("option", { name: "Rendered one" }).click();
  const accessibleDisabledItem = page.getByRole("option", {
    name: "Rendered two",
  });
  await expect
    .element(accessibleDisabledItem)
    .toHaveAttribute("aria-disabled", "true");
  await expect.element(accessibleDisabledItem).not.toHaveAttribute("disabled");
  await expect
    .element(accessibleDisabledItem)
    .toHaveAttribute("data-truly-disabled", "false");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(accessibleDisabledItem).toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7376#discussion_r3901879752
test("skips a disabled item resolved below it", async () => {
  await page.getByRole("option", { name: "Nested one" }).click();
  await expect
    .element(page.getByRole("option", { name: "Nested two" }))
    .toHaveAttribute("disabled");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("option", { name: "Nested three" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7376#discussion_r3900826323
test("skips a disabled item with an inactive Focusable", async () => {
  await page.getByRole("option", { name: "Inactive one" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("option", { name: "Inactive three" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7376#discussion_r3901879752
test("skips a disabled item with an inactive Focusable below it", async () => {
  await page.getByRole("option", { name: "Rendered inactive one" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("option", { name: "Rendered inactive three" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7376#discussion_r3904362936
test("moves to an accessible disabled item with an active Focusable below it", async () => {
  await page.getByRole("option", { name: "Rendered active one" }).click();
  const accessibleDisabledItem = page.getByRole("option", {
    name: "Rendered active two",
  });
  await expect
    .element(accessibleDisabledItem)
    .toHaveAttribute("data-truly-disabled", "false");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(accessibleDisabledItem).toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7376#discussion_r3902849677
test("skips a directly disabled item with an inactive accessible Focusable", async () => {
  await page
    .getByRole("option", { name: "Direct accessible inactive one" })
    .click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(
      page.getByRole("option", { name: "Direct accessible inactive three" }),
    )
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7376#discussion_r3902849677
test("skips an inherited disabled item with an inactive accessible Focusable", async () => {
  await page
    .getByRole("option", { name: "Inherited accessible inactive one" })
    .click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(
      page.getByRole("option", { name: "Inherited accessible inactive three" }),
    )
    .toHaveFocus();
});
