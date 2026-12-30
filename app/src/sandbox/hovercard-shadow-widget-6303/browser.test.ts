import { expect, test } from "vitest";
import { page } from "vitest/browser";

const afterHideTimeout = 600;

// Reproduces https://github.com/ariakit/ariakit/issues/6303
test("keeps the hovercard visible when the pointer is over a shadow root widget", async () => {
  const dialog = page.getByRole("dialog", { name: "Profile card" });

  await page.getByRole("link", { name: "@ariakit.com" }).hover();
  await expect.element(dialog).toBeVisible();

  await page.getByText("Toolkit with accessible components.").hover();
  await page.getByRole("button", { name: "Follow" }).hover();
  // The default hide timeout is 500ms.
  await new Promise((resolve) => setTimeout(resolve, afterHideTimeout));

  await expect.element(dialog).toBeVisible();
});
