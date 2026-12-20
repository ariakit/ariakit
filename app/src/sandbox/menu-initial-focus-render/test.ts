import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("does not re-render when rendered items keep the same focus element", async () => {
  page.getByRole("button", { name: "Actions" }).element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .toBeVisible();

  // Opening can finish one-time focus work on the next frames. The stable
  // render count has no separate observable completion state to await.
  await flushFrames();

  const menuRenders = page.getByRole("status", { name: "Menu renders" });
  const renderedItemsRenders = page.getByRole("status", {
    name: "Rendered items renders",
  });
  const previousMenuRenders = menuRenders.element().textContent;
  const previousRenderedItemsRenders =
    renderedItemsRenders.element().textContent;

  if (previousMenuRenders == null) {
    throw new Error("Menu render count was not found");
  }
  if (previousRenderedItemsRenders == null) {
    throw new Error("Rendered items render count was not found");
  }

  await page.getByRole("button", { name: "Refresh rendered items" }).click();

  await expect
    .element(renderedItemsRenders)
    .not.toHaveTextContent(previousRenderedItemsRenders);
  await expect.element(menuRenders).toHaveTextContent(previousMenuRenders);
});
