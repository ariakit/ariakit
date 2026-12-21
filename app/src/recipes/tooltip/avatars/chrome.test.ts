import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

// https://github.com/ariakit/ariakit/issues/8089
test("moves the shared tooltip from name to name", async () => {
  const hana = page.getByRole("link", { name: "Hana Kobayashi" });
  await hoverOver(hana);
  await expect
    .element(page.getByRole("tooltip", { name: "Hana Kobayashi" }))
    .toBeVisible();
  await page.getByRole("link", { name: "Tom Becker" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Tom Becker" }))
    .toBeVisible();
  await page.getByRole("link", { name: "3 more members" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "3 more members" }))
    .toBeVisible();
  await expect.element(page.getByRole("tooltip")).toHaveLength(1);
});

test("names each member on keyboard focus", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("tooltip", { name: "Hana Kobayashi" }))
    .toBeVisible();
  await userEvent.tab();
  await expect
    .element(page.getByRole("tooltip", { name: "Tom Becker" }))
    .toBeVisible();
  await expect.element(page.getByRole("tooltip")).toHaveLength(1);
});
