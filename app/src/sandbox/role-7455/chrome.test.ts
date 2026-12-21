import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders native Role helpers and forwards refs and props", async () => {
  expect(page.getByText("⌘K").element().tagName).toBe("KBD");
  await expect
    .element(page.getByText("⌘K"))
    .toHaveAttribute("title", "Command K");
  expect(page.getByRole("separator").element().tagName).toBe("HR");
  await expect
    .element(page.getByRole("separator"))
    .toHaveAttribute("aria-label", "Commands");
  await expect
    .element(page.getByText("September 9"))
    .toHaveAttribute("datetime", "2026-09-09");
  expect(
    page.getByRole("cell", { name: "Open search" }).element().tagName,
  ).toBe("TD");
  await expect
    .element(page.getByRole("cell", { name: "Open search" }))
    .toHaveAttribute("colspan", "2");
  await expect
    .element(page.getByRole("group", { name: "Settings" }))
    .toHaveAttribute("disabled", "");
  await expect
    .element(page.getByRole("option", { name: "Keyboard" }))
    .toHaveAttribute("value", "keyboard");
  await page.getByRole("button", { name: "Inspect elements" }).click();
  await expect
    .element(page.getByRole("status", { name: "Element refs" }))
    .toHaveTextContent("kbd, hr, time, td, fieldset, option");
});

test("preserves render replacement and framework wrapping", async () => {
  expect(page.getByText("Ctrl K").element().tagName).toBe("SPAN");
  await expect
    .element(page.getByText("Ctrl K"))
    .toHaveAttribute("title", "Control K");
  await expect
    .element(page.getByRole("group", { name: "Shortcut" }))
    .toHaveTextContent("Ctrl K");
  await page.getByRole("button", { name: "Inspect elements" }).click();
  await expect
    .element(page.getByRole("status", { name: "Composed ref" }))
    .toHaveTextContent("span");
});
