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

test("takes a click anywhere on the row and strikes a done task", async () => {
  const cash = page.getByRole("checkbox", { name: "Count the cash drawer" });
  const label = page.getByText("Count the cash drawer");
  const row = page.elementLocator(label.element().closest("label")!);
  await expect.element(label).toHaveStyle("text-decoration-line: none");
  // The space above the text, near the corner.
  await row.click({ position: { x: 60, y: 3 } });
  await expect.element(cash).toBeChecked();
  await expect.element(label).toHaveStyle("text-decoration-line: line-through");
});
