import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6849
test("keeps descendants of a persistent form inside the dialog context", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });
  const input = page.getByRole("textbox", { name: "Persistent form field" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  await input.click();
  await expect.element(input).toHaveFocus();
  await expect.element(dialog).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/6344
test("keeps the documented behavior after the dialog has been focused", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });
  const insideFieldInput = page.getByRole("textbox", { name: "Inside field" });
  const notificationFieldInput = page.getByRole("textbox", {
    name: "Notification field",
  });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  // Focusing inside the dialog first is the documented, working path.
  await insideFieldInput.click();
  await expect.element(insideFieldInput).toHaveFocus();

  await notificationFieldInput.click();
  await expect.element(notificationFieldInput).toHaveFocus();
  await expect.element(dialog).toBeVisible();
});

test("still closes when interacting outside before the dialog is focused", async () => {
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Dialog" }))
    .toBeVisible();

  await page.getByRole("textbox", { name: "Outside field" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Dialog", includeHidden: true }))
    .not.toBeVisible();
});
