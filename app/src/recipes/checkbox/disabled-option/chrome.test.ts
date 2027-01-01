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

test("toggles the other categories and allows all of them", async () => {
  const group = page.getByRole("group", { name: "Cookies" });
  const preferences = group.getByRole("checkbox", { name: "Preferences" });
  const analytics = group.getByRole("checkbox", { name: "Analytics" });
  await group.getByText("Preferences").click();
  await expect.element(preferences).not.toBeChecked();
  await expect.element(analytics).not.toBeChecked();
  await page.getByRole("button", { name: "Allow all" }).click();
  await expect.element(preferences).toBeChecked();
  await expect.element(analytics).toBeChecked();
});
