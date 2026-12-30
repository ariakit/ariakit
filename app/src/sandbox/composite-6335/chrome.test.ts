import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6335
test("clearing the page field does not crash the app", async () => {
  await expect
    .element(page.getByRole("option", { name: "Item 1" }))
    .toBeInTheDocument();
  const input = page.getByRole("spinbutton", { name: "Page" });
  await input.click();
  // Clearing the field makes the page number NaN, a transient state while the
  // user types another page number
  await input.clear();
  await expect.element(input).toHaveValue(null);
  await expect
    .element(page.getByRole("option", { name: "Item 1" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("listbox", { name: "Results" }))
    .toBeInTheDocument();
  // The app stays usable: typing a new page number renders that page
  await userEvent.keyboard("2");
  await expect
    .element(page.getByRole("option", { name: "Item 6" }))
    .toBeInTheDocument();
});
