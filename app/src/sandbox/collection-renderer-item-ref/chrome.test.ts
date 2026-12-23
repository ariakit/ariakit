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

// The component that calls the hook also renders again when the renderer
// receives an element, which makes a new inline ref for each item.
// https://github.com/ariakit/ariakit/issues/9023
test("renders measured items that use an inline ref in a component that calls the hook", async () => {
  await page.getByRole("button", { name: "Show notifications" }).click();
  const third = page.getByText("Notification 3", { exact: true });
  await expect.element(third).toBeVisible();

  page
    .getByRole("region", { name: "Notification list" })
    .element().scrollTop = 1600;
  await expect
    .element(page.getByText("Notification 52", { exact: true }))
    .toBeInViewport();

  await page.getByRole("button", { name: "Go to notification 3" }).click();
  await expect.element(third).toHaveFocus();
  await expect.element(third).toBeInViewport();
});
