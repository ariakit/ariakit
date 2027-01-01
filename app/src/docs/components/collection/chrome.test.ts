import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("counts the items that the children render", async () => {
  const status = page.getByRole("status");
  await expect.element(status).toHaveTextContent("Number of fruits: 2");
  await page.getByRole("button", { name: "Show more" }).click();
  await expect.element(page.getByText("Strawberry")).toBeVisible();
  await expect.element(status).toHaveTextContent("Number of fruits: 4");
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("Strawberry")).not.toBeInTheDocument();
  await expect.element(status).toHaveTextContent("Number of fruits: 2");
  await expect
    .element(page.getByRole("button", { name: "Show more" }))
    .toHaveFocus();
});
