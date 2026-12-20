import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6892
test("accessible disabled selects do not submit values", async () => {
  await page
    .getByRole("button", { name: "Submit transformed selects" })
    .click();

  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("select-rendered, combobox-rendered");
});

// https://github.com/ariakit/ariakit/issues/6892
test("aria-disabled selects do not submit values", async () => {
  await expect
    .element(page.getByRole("combobox", { name: "Select aria disabled" }))
    .toHaveAttribute("aria-disabled", "true");
  await expect
    .element(page.getByRole("combobox", { name: "Combobox aria disabled" }))
    .toHaveAttribute("aria-disabled", "true");

  await page
    .getByRole("button", { name: "Submit transformed selects" })
    .click();

  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("select-rendered, combobox-rendered");
});

// https://github.com/ariakit/ariakit/issues/6892
test("rendered disabled selects do not submit values", async () => {
  await page
    .getByRole("checkbox", { name: "Disable rendered selects" })
    .click();

  await expect
    .element(page.getByRole("combobox", { name: "Select rendered" }))
    .toHaveAttribute("aria-disabled", "true");
  await expect
    .element(page.getByRole("combobox", { name: "Combobox rendered" }))
    .toHaveAttribute("aria-disabled", "true");

  await page
    .getByRole("button", { name: "Submit transformed selects" })
    .click();

  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("No values submitted");
});
