import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("https://github.com/ariakit/ariakit/issues/4324", async () => {
  const button = page.getByRole("button", { name: "Provider Add block" });
  const dialog = page.getByRole("dialog", { name: "Provider Add block" });
  await button.click();
  await expect.element(dialog).toBeVisible();

  window.scrollTo(0, document.body.scrollHeight);
  await userEvent.pointer({ coords: { x: 10, y: 10 }, keys: "[MouseLeft]" });
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).not.toBeInViewport();
});
