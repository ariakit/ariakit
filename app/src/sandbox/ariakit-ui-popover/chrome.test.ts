import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { countAnimations } from "#app/test-utils/browser/ariakit-ui.ts";

// The popovers held open in this sandbox mark every popover that already exists
// when they open as outside them, and Ariakit then ignores Escape on it. The
// live popover renders in a portal and mounts on open to avoid the marks, and
// this test guards that it still closes on Escape.
// https://github.com/ariakit/ariakit/issues/7463
test("closes the live popover on Escape while others are held open", async () => {
  const disclosure = page.getByRole("button", { name: "Event details" });
  await disclosure.click();
  const popover = page.getByRole("dialog", { name: "Design review" });
  await expect.element(popover).toBeVisible();
  // The popover renders in a portal, outside its box.
  await expect
    .element(
      page
        .getByRole("article", { name: "Opened on click" })
        .getByRole("dialog"),
    )
    .toHaveLength(0);
  await expect
    .element(popover.getByRole("button", { name: "Close" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(popover).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
  // The held popovers ignore Escape and stay open.
  await expect
    .element(
      page
        .getByRole("article", { name: "Default" })
        .getByRole("dialog", { name: "Team meeting" }),
    )
    .toBeVisible();
});

test("closes the live popover on a click outside", async () => {
  await page.getByRole("button", { name: "Event details" }).click();
  const popover = page.getByRole("dialog", { name: "Design review" });
  await expect.element(popover).toBeVisible();
  await page.getByRole("heading", { name: "Opened on click" }).click();
  await expect.element(popover).not.toBeInTheDocument();
});

test("closes a held popover from its dismiss and reopens it from its disclosure", async () => {
  const box = page.getByRole("article", { name: "Brand callout" });
  const popover = box.getByRole("dialog", { name: "New: saved views" });
  await expect.element(popover).toBeVisible();
  await box.getByRole("button", { name: "Got it" }).click();
  await expect.element(popover).not.toBeInTheDocument();
  await box.getByRole("button", { name: "Views" }).click();
  await expect.element(popover).toBeVisible();
});

test("closes a popover from a dismiss without children", async () => {
  const box = page.getByRole("article", { name: "Close button" });
  const popover = box.getByRole("dialog", { name: "Notifications" });
  await expect.element(popover).toBeVisible();
  await box.getByRole("button", { name: "Dismiss popup" }).click();
  await expect.element(popover).not.toBeInTheDocument();
  await box.getByRole("button", { name: "Notifications" }).click();
  await expect.element(popover).toBeVisible();
});

test("describes a popover that has no heading", async () => {
  const popover = page
    .getByRole("article", { name: "Compact frame" })
    .getByRole("dialog", { name: "Share" });
  await expect
    .element(popover)
    .toHaveAccessibleDescription("Anyone with the link can view.");
});

// The entry transition runs for a few hundred milliseconds from the frame that
// shows the popover, so a regression is still running when the visibility
// assertion passes.
test("runs no popover animation when the user prefers reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Event details" }).click();
  const popover = page.getByRole("dialog", { name: "Design review" });
  await expect.element(popover).toBeVisible();
  expect(countAnimations(popover)).toBe(0);
});

// Every ariakit-ui-* sandbox builds its boxes from the same example component,
// so one sandbox guards the More info popover for all of them. The popovers
// held open here mark the grid as outside them, and Ariakit reads that mark
// from an element's ancestors, so the popover closes on Escape only while it
// renders in a portal.
// https://github.com/ariakit/ariakit/issues/7463
test("closes the More info popover of a box on Escape", async () => {
  const moreInfo = page
    .getByRole("article", { name: "Default" })
    .getByRole("button", { name: "More info" });
  await moreInfo.click();
  const popover = page.getByRole("dialog", { name: "Default" });
  await expect.element(popover).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(popover).not.toBeInTheDocument();
  await expect.element(moreInfo).toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/8260#discussion_r4442606556
test("keeps the selected push of the disclosure while open and hovered", async () => {
  const disclosure = page.getByRole("button", { name: "View options" });
  const getBackground = (button: typeof disclosure) =>
    getComputedStyle(button.element()).backgroundColor;
  const restBackground = getBackground(disclosure);
  // A selected button with the same props shows the expected surface.
  const selectedBackground = getBackground(
    page.getByRole("button", { name: "Current view" }),
  );
  expect(selectedBackground).not.toBe(restBackground);
  await disclosure.click();
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "true");
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .poll(() =>
      getComputedStyle(disclosure.element()).getPropertyValue(
        "background-color",
      ),
    )
    .toBe(selectedBackground);
  await disclosure.hover();
  await expect
    .poll(() =>
      getComputedStyle(disclosure.element()).getPropertyValue(
        "background-color",
      ),
    )
    .toBe(selectedBackground);
});

// https://github.com/ariakit/ariakit/pull/7465#discussion_r3992662589
test("names an icon-only dismiss whose label prop is undefined", async () => {
  const popover = page
    .getByRole("article", { name: "Dismiss with an optional label" })
    .getByRole("dialog", { name: "Messages" });
  await expect
    .element(popover.getByRole("button", { name: "Dismiss popup" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8361
test("names an icon-only dismiss whose children are empty", async () => {
  const box = page.getByRole("article", {
    name: "Dismiss with an empty label",
  });
  const popover = box.getByRole("dialog", { name: "Reminders" });
  await expect.element(popover).toBeVisible();
  const dismiss = popover.getByRole("button", { name: "Dismiss popup" });
  // The icon is hidden from the accessibility tree.
  await expect.element(dismiss.getByCss("svg")).toBeVisible();
  await dismiss.click();
  await expect.element(popover).not.toBeInTheDocument();
});
