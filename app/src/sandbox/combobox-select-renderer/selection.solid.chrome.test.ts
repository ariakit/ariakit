import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the selected row or its group rendered only while open", async () => {
  await page.getByRole("button", { name: "Use SelectRenderer" }).click();
  const section = page.getByRole("region", { name: "Saved fruit" });
  const select = section.getByRole("combobox");
  const plum = section.getByRole("option", { name: "Plum" });
  const pear = section.getByRole("option", { name: "Pear" });
  await expect.element(section.getByRole("option")).toHaveLength(0);
  await select.click();
  await expect.element(plum).toBeVisible();
  await expect.element(section.getByRole("option")).toHaveLength(3);
  await expect.element(pear).not.toBeInTheDocument();
  await section.getByRole("button", { name: "Use saved fruit" }).click();
  await expect.element(pear).toBeVisible();
  await expect.element(section.getByRole("option")).toHaveLength(3);
  await expect.element(plum).not.toBeInTheDocument();
  await select.click();
  await expect.element(section.getByRole("option")).toHaveLength(0);
});
