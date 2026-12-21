import { expect, test } from "vitest";
import { page } from "vitest/browser";

const names = ["Contacts", "Messages", "Files", "Calendar events"];

test("starts in the mixed state and checks all items from it", async () => {
  const group = page.getByRole("group", { name: "Data to export" });
  const all = group.getByRole("checkbox", { name: "All data" });
  await expect.element(all).toBePartiallyChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Messages" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Files" }))
    .not.toBeChecked();
  await all.click();
  await expect.element(all).toBeChecked();
  for (const name of names) {
    await expect.element(page.getByRole("checkbox", { name })).toBeChecked();
  }
  await all.click();
  await expect.element(all).not.toBeChecked();
  await expect.element(all).not.toBePartiallyChecked();
  for (const name of names) {
    await expect
      .element(page.getByRole("checkbox", { name }))
      .not.toBeChecked();
  }
});

test("follows the state of the items", async () => {
  const all = page.getByRole("checkbox", { name: "All data" });
  await page.getByText("Messages").click();
  await expect.element(all).not.toBeChecked();
  await expect.element(all).not.toBePartiallyChecked();
  await page.getByText("Files").click();
  await expect.element(all).toBePartiallyChecked();
  for (const name of ["Contacts", "Messages", "Calendar events"]) {
    await page.getByText(name).click();
  }
  await expect.element(all).toBeChecked();
  await expect.element(all).not.toBePartiallyChecked();
});

test("lists the items in aria-controls", async () => {
  const ids = names.map(
    (name) => page.getByRole("checkbox", { name }).element().id,
  );
  await expect
    .element(page.getByRole("checkbox", { name: "All data" }))
    .toHaveAttribute("aria-controls", ids.join(" "));
});
