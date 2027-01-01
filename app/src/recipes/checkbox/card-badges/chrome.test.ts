import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("reads the badge after the add-on name and the price last", async () => {
  const group = page.getByRole("group", { name: "Add-ons" });
  const setup = group.getByRole("checkbox", { name: "Home setup New $29" });
  await expect.element(setup).not.toBeChecked();
  await expect
    .element(setup)
    .toHaveAccessibleDescription("We install it and move your data");
  await expect
    .element(group.getByRole("checkbox", { name: "Gift wrap $5" }))
    .not.toBeChecked();
});

test("adds the checked add-ons to the total", async () => {
  const group = page.getByRole("group", { name: "Add-ons" });
  const total = page.getByRole("status");
  await expect.element(total).toMatchTextContent("$1,348");
  await group.getByText("Home setup").click();
  await expect.element(total).toMatchTextContent("$1,377");
  await group.getByText("Extended warranty").click();
  await expect.element(total).toMatchTextContent("$1,328");
});
