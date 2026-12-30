import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/3323
test("pressing Enter with no matching items does not submit the form", async () => {
  await page.getByRole("combobox", { name: "Favorite fruit" }).click();
  await userEvent.keyboard("asdasd");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByText("Form submitted"))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/3323
test("pressing Shift+Enter with no matching items does not submit the form", async () => {
  await page.getByRole("combobox", { name: "Favorite fruit" }).click();
  await userEvent.keyboard("asdasd");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .not.toBeInTheDocument();
  await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
  await expect
    .element(page.getByText("Form submitted"))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/3323
test("pressing Enter with a matching item selects it without submitting the form", async () => {
  await page.getByRole("combobox", { name: "Favorite fruit" }).click();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toBeVisible();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByText("Form submitted"))
    .not.toBeInTheDocument();
});
