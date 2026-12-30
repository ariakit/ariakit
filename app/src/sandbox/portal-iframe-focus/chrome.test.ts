import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// Firefox makes the iframe document its own tab stop, and Safari skips buttons
// during sequential focus navigation by default. Tab moves from the panel
// straight to the iframe button only in Chrome.

// https://github.com/ariakit/ariakit/issues/7963
test("tabs to the iframe button after focus leaves and returns to the portal", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Contract document preview']"),
  );
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toBeVisible();

  await page.getByRole("button", { name: "Preview settings" }).click();
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveFocus();
  await page.getByRole("textbox", { name: "Document title" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Document title" }))
    .toHaveFocus();
  // Portal makes its tab stops temporarily not tabbable on the next animation
  // frame after focus leaves it. No user-visible state tracks that update.
  await flushFrames();

  await page.getByRole("button", { name: "Preview settings" }).click();
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7963
test("tabs to the iframe button after several keyboard round trips", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Contract document preview']"),
  );
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toBeVisible();

  await page.getByRole("textbox", { name: "Document title" }).click();
  for (let i = 0; i < 2; i++) {
    await userEvent.tab();
    await expect
      .element(page.getByRole("button", { name: "Preview settings" }))
      .toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect
      .element(page.getByRole("textbox", { name: "Document title" }))
      .toHaveFocus();
    // Portal makes its tab stops temporarily not tabbable on the next animation
    // frame after focus leaves it. No user-visible state tracks that update.
    await flushFrames();
  }

  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7974
test("keeps the portal tab stops while focus is in the iframe", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Contract document preview']"),
  );
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toBeVisible();

  await page.getByRole("textbox", { name: "Document title" }).click();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveFocus();
  // Portal would make its tab stops temporarily not tabbable on the next
  // animation frame after focus leaves it. Cross that frame before checking
  // that the tab stops remain.
  await flushFrames();

  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7974
test("tabs from the iframe button to the element after the portal", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Contract document preview']"),
  );
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toBeVisible();

  await page.getByRole("textbox", { name: "Document title" }).click();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveFocus();
  // Portal would make its tab stops temporarily not tabbable on the next
  // animation frame after focus leaves it. Cross that frame before leaving the
  // iframe.
  await flushFrames();

  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Save document" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7974
test("restores the portal tab stops when clicking into the iframe", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Contract document preview']"),
  );
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toBeVisible();

  await page.getByRole("button", { name: "Preview settings" }).click();
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveFocus();
  await page.getByRole("textbox", { name: "Document title" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Document title" }))
    .toHaveFocus();
  // Portal makes its tab stops temporarily not tabbable on the next animation
  // frame after focus leaves it. No user-visible state tracks that update.
  await flushFrames();

  await frame.getByRole("button", { name: "Download document" }).click();
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Save document" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7974
test("disables the portal tab stops when clicking out of the iframe", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Contract document preview']"),
  );
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toBeVisible();

  await page.getByRole("textbox", { name: "Document title" }).click();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveFocus();
  await page.getByRole("textbox", { name: "Document title" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Document title" }))
    .toHaveFocus();

  // Focus left the portal, so its tab stops are out of the tab order like after
  // focus leaves a portal control.
  await expect
    .element(page.getByRole("button", { name: "Preview settings" }))
    .toHaveAttribute("tabindex", "-1");
  await expect
    .element(frame.getByRole("button", { name: "Download document" }))
    .toHaveAttribute("tabindex", "-1");
});

// Firefox ignores the programmatic focus that moves into the iframe here, so
// this check also runs only in Chrome.
// https://github.com/ariakit/ariakit/issues/7963
test("moves focus into the iframe when entering a toolbar container", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Signature pad']"),
  );
  await expect
    .element(frame.getByRole("button", { name: "Clear signature" }))
    .toBeVisible();

  await page.getByRole("button", { name: "Bold" }).click();
  await expect
    .element(page.getByRole("button", { name: "Bold" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("group", { name: "Signature pad" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(frame.getByRole("button", { name: "Clear signature" }))
    .toHaveFocus();
});
