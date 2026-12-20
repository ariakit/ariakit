import { expect, test } from "vitest";
import { page, server, userEvent } from "vitest/browser";
import type { LocatorSelectors } from "vitest/browser";

async function checkRadioFocus(scope: LocatorSelectors) {
  const first = scope.getByRole("radio", { name: "Option 1" });
  const second = scope.getByRole("radio", { name: "Option 2" });
  const third = scope.getByRole("radio", { name: "Option 3" });
  const after = scope.getByRole("button", { name: "After" });
  await expect.element(first).toHaveFocus();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(second).toHaveFocus();
  await expect.element(second).toBeChecked();

  third.element().focus();
  await expect.element(third).toHaveFocus();
  await expect.element(third).not.toBeChecked();
  await expect.element(second).toBeChecked();

  // Safari may skip buttons during Tab navigation after programmatic focus.
  if (server.browser === "webkit") {
    after.element().focus();
  } else {
    await userEvent.tab();
  }
  await expect.element(after).toHaveFocus();

  await userEvent.tab({ shift: true });
  await expect.element(second).toHaveFocus();
  await expect.element(second).toBeChecked();
  await expect.element(third).not.toBeChecked();
}

test("Shift+Tab moves focus back to the checked radio", async () => {
  await userEvent.tab();
  await checkRadioFocus(page);
});

test("Shift+Tab moves focus back to the checked iframe radio", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Embedded options']"),
  );
  await frame.getByRole("radio", { name: "Option 1" }).click();
  await checkRadioFocus(frame);
});
