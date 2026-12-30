import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("tells why the necessary cookies stay on", async () => {
  const group = page.getByRole("group", { name: "Cookies" });
  const necessary = group.getByRole("checkbox", { name: "Strictly necessary" });
  await expect.element(necessary).toBeChecked();
  await expect.element(necessary).toBeDisabled();
  await expect
    .element(necessary)
    .toHaveAccessibleDescription(
      "Always on. Sign-in and security need these cookies.",
    );
  // A normal click waits for the disabled control to become enabled.
  const label = group.getByText("Strictly necessary");
  await label.hover();
  await label.click({ force: true });
  await expect.element(necessary).toBeChecked();
});

test("toggles the other categories", async () => {
  const group = page.getByRole("group", { name: "Cookies" });
  await expect
    .element(group.getByRole("checkbox", { name: "Analytics" }))
    .toBeChecked();
  await group.getByText("Marketing").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Marketing" }))
    .toBeChecked();
  await group.getByText("Analytics").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Analytics" }))
    .not.toBeChecked();
});
