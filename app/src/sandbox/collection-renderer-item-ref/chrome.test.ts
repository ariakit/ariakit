import { expect, test } from "vitest";
import { page } from "vitest/browser";

// The renderer renders again when it receives the element of an item. An inline
// ref must not get the element again because of that render.
test("renders measured items that also use an inline ref", async () => {
  const third = page.getByText("Message 3", { exact: true });
  await expect.element(third).toBeVisible();

  page.getByRole("region", { name: "Message list" }).element().scrollTop = 1600;
  await expect
    .element(page.getByText("Message 52", { exact: true }))
    .toBeInViewport();

  await page.getByRole("button", { name: "Go to message 3" }).click();
  await expect.element(third).toHaveFocus();
  await expect.element(third).toBeInViewport();
});
