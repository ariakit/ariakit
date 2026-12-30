import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

const spyOnAlert = () => vi.spyOn(window, "alert").mockImplementation(() => {});

test("disabled select is visually and semantically disabled", async () => {
  const button = page.getByRole("combobox", { name: "Favorite fruit" });
  await expect.element(button).toBeDisabled();
  await expect.element(button).toHaveAttribute("aria-disabled", "true");
  await expect.element(button).toHaveStyle("pointer-events: none");
});

test("disabled select cannot be opened with click", async () => {
  await page
    .getByRole("combobox", { name: "Favorite fruit" })
    .click({ force: true });
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});

test("disabled select cannot be opened with keyboard", async () => {
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab({ shift: true });

  await expect
    .element(page.getByRole("button", { name: "Submit" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});

test("disabled select does not submit value", async () => {
  using alert = spyOnAlert();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(alert).toHaveBeenCalledWith(null);
});
