import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// See https://github.com/ariakit/ariakit/pull/6143
function installCount() {
  return page
    .getByRole("status", {
      name: "Parent hovercard mousemove listener installs",
    })
    .element().textContent;
}

test("toggling a nested hovercard does not reinstall the parent mousemove listener", async () => {
  const button = page.getByRole("button", { name: "Toggle nested" });
  const nestedHovercardDialog = page.getByRole("dialog", {
    name: "Nested hovercard",
  });

  await expect
    .element(page.getByRole("dialog", { name: "Parent hovercard" }))
    .toBeVisible();
  const initialInstalls = installCount();

  // Mounting a nested hovercard must not reinstall the parent's listener.
  await button.click();
  await expect.element(nestedHovercardDialog).toBeVisible();
  expect(installCount()).toBe(initialInstalls);

  // Unmounting the nested hovercard must not reinstall it either.
  await button.click();
  await expect.element(nestedHovercardDialog).not.toBeInTheDocument();
  expect(installCount()).toBe(initialInstalls);
});

test("closes nested hovercard on Escape when focus is outside", async () => {
  const parentHovercardDialog = page.getByRole("dialog", {
    name: "Parent hovercard",
  });
  const nestedHovercardDialog = page.getByRole("dialog", {
    name: "Nested hovercard",
  });
  const input = page.getByRole("textbox", { name: "Outside input" });

  await expect.element(parentHovercardDialog).toBeVisible();

  await page.getByRole("button", { name: "Toggle nested" }).click();
  await expect.element(nestedHovercardDialog).toBeVisible();

  await input.click();
  await expect.element(input).toHaveFocus();
  await expect.element(nestedHovercardDialog).toBeVisible();

  await userEvent.keyboard("{Escape}");
  await expect.element(nestedHovercardDialog).not.toBeInTheDocument();
  await expect.element(parentHovercardDialog).toBeVisible();
});
