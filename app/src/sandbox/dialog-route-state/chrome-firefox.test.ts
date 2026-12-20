import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7036
test("hide on escape with a persistent nested hovercard", async () => {
  await page.getByRole("checkbox", { name: "Include preview" }).click();
  await page.getByRole("link", { name: "Post" }).click();
  await expect.element(page.getByText("Feature preview")).toBeVisible();

  await userEvent.keyboard("{Escape}");

  await expect
    .element(page.getByRole("dialog", { name: "Post" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByText("Feature preview"))
    .not.toBeInTheDocument();
});
