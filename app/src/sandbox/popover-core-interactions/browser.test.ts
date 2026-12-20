import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("does not scroll when opening the controlled popover", async () => {
  await page.viewport(800, 600);

  document.body.style.paddingTop = "250px";
  window.scrollTo({ top: 250 });
  page.getByRole("button", { name: "Review invite" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("dialog", { name: "Review meeting" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Confirm" }))
    .toHaveFocus();
  await expect.poll(() => window.scrollY).toBe(250);
});
