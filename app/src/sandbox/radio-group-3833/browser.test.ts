import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

test("Tab moves focus between groups", async () => {
  // Check a radio so the group has a selection — Tab behavior differs when a
  // radio is checked vs. when none is checked.
  await page.getByRole("radio", { name: "Apple" }).click();
  await expect
    .element(page.getByRole("radio", { name: "Apple" }))
    .toBeChecked();

  await userEvent.tab();
  await expect
    .element(page.getByRole("radio", { name: "Potato" }))
    .toHaveFocus();

  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole("radio", { name: "Apple" }))
    .toHaveFocus();
});

test("form submission serializes values per group", async () => {
  using alert = vi.spyOn(window, "alert").mockImplementation(() => {});

  await page.getByRole("radio", { name: "Orange" }).click();
  await page.getByRole("radio", { name: "Carrot" }).click();
  await page.getByRole("button", { name: "Submit" }).click();

  await expect.poll(() => alert.mock.calls).toHaveLength(1);
  const data = JSON.parse(alert.mock.calls[0]?.[0]);

  expect(Object.keys(data)).toHaveLength(2);

  expect(Object.values(data)).toContain("orange");
  expect(Object.values(data)).toContain("carrot");
});
