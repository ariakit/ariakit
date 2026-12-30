import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

for (const trigger of ["click", "Enter", "Space"] as const) {
  test(`opens from the disclosure with ${trigger}`, async () => {
    const disclosure = page.getByRole("button", { name: "Show modal" });
    if (trigger === "click") {
      await disclosure.click();
    } else if (trigger === "Enter") {
      disclosure.element().focus();
      await userEvent.keyboard("{Enter}");
    } else {
      disclosure.element().focus();
      await userEvent.keyboard(" ");
    }

    await expect
      .element(page.getByRole("dialog", { name: "Success" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "OK" }))
      .toHaveFocus();
  });
}

test("keeps the only dialog button as the page's sole tab stop", async () => {
  await page.getByRole("button", { name: "Show modal" }).click();
  const ok = page.getByRole("button", { name: "OK" });
  await expect.element(ok).toHaveFocus();
  // Tab can reach the browser's own controls before returning to the page.
  // https://github.com/ariakit/ariakit/issues/7092#issuecomment-5227754640
  for (const shift of [false, true]) {
    await userEvent.tab({ shift });
    if (document.activeElement === document.body) {
      await userEvent.tab({ shift: !shift });
      // The tester iframe can be another stop on the way back.
      if (document.activeElement === document.body) {
        await userEvent.tab({ shift: !shift });
      }
    }
    await expect.element(ok).toHaveFocus();
  }
  expect(
    page
      .getByRole("button", { name: "Show modal", includeHidden: true })
      .element()
      .closest("[inert]"),
  ).not.toBeNull();
});

test("closes with Escape and restores disclosure focus", async () => {
  const disclosure = page.getByRole("button", { name: "Show modal" });
  await disclosure.click();
  await userEvent.keyboard("{Escape}");

  await expect
    .element(page.getByRole("dialog", { name: "Success" }))
    .not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("closes on outside click without restoring disclosure focus", async () => {
  const disclosure = page.getByRole("button", { name: "Show modal" });
  await disclosure.click();
  // The modal makes the outside button inert and covers it with its backdrop.
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });

  await expect
    .element(page.getByRole("dialog", { name: "Success" }))
    .not.toBeInTheDocument();
  await expect.element(disclosure).not.toHaveFocus();
});

// The fix for #7616 runs onClose before the open state changes, so the outside
// interaction must be recorded before the close request for this to hold.
// https://github.com/ariakit/ariakit/issues/7616
test("closes on a synchronous outside click without restoring disclosure focus", async () => {
  const dialog = page.getByRole("dialog", { name: "Details" });

  const disclosure = page.getByRole("button", { name: "Show details" });
  await disclosure.click();
  await expect.element(dialog).toBeVisible();

  await page.getByText("Text outside the details").click();
  await expect.element(dialog).not.toBeInTheDocument();
  expect(document.body).toHaveFocus();
});

// The fix for #7616 runs onClose before the open state changes, so hiding the
// store from onClose must not dispatch the close event again.
// https://github.com/ariakit/ariakit/issues/7616
test("closes once when onClose hides the store on Escape", async () => {
  const dialog = page.getByRole("dialog", { name: "Settings" });

  await page.getByRole("button", { name: "Show settings" }).click();
  await expect.element(dialog).toBeVisible();

  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect
    .element(page.getByText("Settings close events: 1"))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7616
test("closes once when onClose hides the store from the dismiss button", async () => {
  const dialog = page.getByRole("dialog", { name: "Settings" });

  await page.getByRole("button", { name: "Show settings" }).click();
  await expect.element(dialog).toBeVisible();

  await page.getByRole("button", { name: "Close settings" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect
    .element(page.getByText("Settings close events: 1"))
    .toBeVisible();
});

for (const trigger of ["click", "Enter", "Space"] as const) {
  test(`closes from the dismiss button with ${trigger}`, async () => {
    const disclosure = page.getByRole("button", { name: "Show modal" });
    await disclosure.click();
    const dismiss = page.getByRole("button", { name: "OK" });

    if (trigger === "click") {
      await dismiss.click();
    } else if (trigger === "Enter") {
      dismiss.element().focus();
      await userEvent.keyboard("{Enter}");
    } else {
      dismiss.element().focus();
      await userEvent.keyboard(" ");
    }

    await expect
      .element(page.getByRole("dialog", { name: "Success" }))
      .not.toBeInTheDocument();
    await expect.element(disclosure).toHaveFocus();
  });
}
