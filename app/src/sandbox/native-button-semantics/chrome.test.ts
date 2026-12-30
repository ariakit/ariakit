import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectNativeButtonTypes } from "./button-types.test-helper.ts";

test("sets native button types and preserves custom tags", async () => {
  await expectNativeButtonTypes(page);
  await expect
    .element(page.getByRole("button", { name: "Default button" }))
    .not.toHaveAttribute("role");
  await expect
    .element(page.getByRole("link", { name: "Link button" }))
    .not.toHaveAttribute("role");
});

test("preserves custom element semantics", async () => {
  await expect
    .element(page.getByText("Focusable div"))
    .toHaveAttribute("tabindex", "0");
  await expect
    .element(page.getByRole("link", { name: "Disabled anchor" }))
    .toHaveAttribute("tabindex", "-1");
  await expect
    .element(page.getByRole("link", { name: "Disabled anchor" }))
    .not.toHaveAttribute("disabled");
  await expect
    .element(page.getByRole("button", { name: "Disabled button" }))
    .toHaveAttribute("disabled");
});

test("updates custom focusability", async () => {
  const focusable = page.getByText("Focusable div");
  await expect.element(focusable).toHaveAttribute("tabindex", "0");

  await page.getByRole("button", { name: "Toggle focusable" }).click();
  await expect.element(focusable).not.toHaveAttribute("tabindex");

  await page.getByRole("button", { name: "Toggle focusable" }).click();
  await expect.element(focusable).toHaveAttribute("tabindex", "0");
});

test("clears submit focus visibility when focusable is disabled", async () => {
  const button = page.getByRole("button", { name: "Submit focus target" });
  button.element().focus();
  await userEvent.keyboard("a");
  await expect.element(button).toHaveAttribute("data-focus-visible", "true");

  await userEvent.keyboard("f");
  await expect.element(button).not.toHaveAttribute("data-focus-visible");
});
