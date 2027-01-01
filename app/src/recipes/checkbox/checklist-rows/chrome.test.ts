import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("checks a task with a click on its row and counts it", async () => {
  const group = page.getByRole("group", { name: "Before we open" });
  const chairs = group.getByRole("checkbox", { name: "Set out the chairs" });
  const status = page.getByRole("status");
  await expect
    .element(
      group.getByRole("checkbox", { name: "Warm up the coffee machine" }),
    )
    .toBeChecked();
  await expect.element(chairs).not.toBeChecked();
  await expect.element(status).toHaveTextContent("1 of 4 done");
  await group.getByText("Set out the chairs").click();
  await expect.element(chairs).toBeChecked();
  await expect.element(status).toHaveTextContent("2 of 4 done");
  await group.getByText("Set out the chairs").click();
  await expect.element(chairs).not.toBeChecked();
  await expect.element(status).toHaveTextContent("1 of 4 done");
});
