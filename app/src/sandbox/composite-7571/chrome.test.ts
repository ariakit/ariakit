import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7571
test("does not replay a consumed move when the provider remounts", async () => {
  await page.getByRole("button", { name: "Focus italic" }).click();
  await expect
    .element(page.getByRole("button", { name: "Italic" }))
    .toHaveFocus();
  await page.getByRole("button", { name: "Hide toolbar" }).click();
  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .not.toBeInTheDocument();
  await page.getByRole("button", { name: "Show toolbar" }).click();
  await expect
    .element(page.getByRole("button", { name: "Hide toolbar" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7571
test("does not replay a cancelled move after its target returns", async () => {
  await page.getByRole("button", { name: "Hide toolbar" }).click();
  await page.getByRole("button", { name: "Focus italic" }).click();
  await page.getByRole("button", { name: "Select bold" }).click();
  await page.getByRole("button", { name: "Select italic" }).click();
  await page.getByRole("button", { name: "Show toolbar" }).click();
  await expect
    .element(page.getByRole("button", { name: "Hide toolbar" }))
    .toHaveFocus();
});

for (const target of ["italic", "toolbar"]) {
  test(`preserves a pending move to the ${target} while the provider is absent`, async () => {
    await page.getByRole("button", { name: "Hide toolbar" }).click();
    await expect
      .element(page.getByRole("toolbar", { name: "Formatting" }))
      .not.toBeInTheDocument();
    await page.getByRole("button", { name: `Focus ${target}` }).click();
    await page.getByRole("button", { name: "Show toolbar" }).click();
    const element =
      target === "toolbar"
        ? page.getByRole("toolbar", { name: "Formatting" })
        : page.getByRole("button", { name: "Italic" });
    await expect.element(element).toHaveFocus();
  });
}

test("keeps requests separate when the source store changes", async () => {
  await page.getByRole("button", { name: "Focus italic" }).click();
  await expect
    .element(page.getByRole("button", { name: "Italic" }))
    .toHaveFocus();
  await page
    .getByRole("button", { name: "Focus bold in second document" })
    .click();
  await page.getByRole("button", { name: "Use second document" }).click();
  await expect
    .element(page.getByRole("button", { name: "Bold" }))
    .toHaveFocus();
  await page.getByRole("button", { name: "Use first document" }).click();
  await expect
    .element(page.getByRole("button", { name: "Use second document" }))
    .toHaveFocus();
});

test("keeps move requests independent when only activeId is shared", async () => {
  await page.getByRole("button", { name: "Focus first palette" }).click();
  await expect
    .element(page.getByRole("toolbar", { name: "First palette" }))
    .toHaveFocus();
  await page.getByRole("button", { name: "Focus second palette" }).click();
  await expect
    .element(page.getByRole("toolbar", { name: "Second palette" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7572#discussion_r4067003752
test("focuses an item after an explicit move with a moves-only source", async () => {
  await page.getByRole("button", { name: "Focus green" }).click();
  await expect
    .element(page.getByRole("button", { name: "Green" }))
    .toHaveFocus();
  await expect.element(page.getByText("Moves: 1")).toBeVisible();
});
