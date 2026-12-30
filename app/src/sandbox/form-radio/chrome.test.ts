import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

function spyOnAlert() {
  return vi.spyOn(window, "alert").mockImplementation(() => {});
}

// Tab leaves a group without a checked radio in one step, as with plain HTML
// radios. An extra render of the radio that has focus would add a step for each
// one.
async function tabToSubmit() {
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Submit" }))
    .toHaveFocus();
}

test("focus on the first radio button by tabbing", async () => {
  await expect
    .element(page.getByRole("radio", { name: "Red" }))
    .not.toHaveFocus();
  await expect
    .element(page.getByRole("radio", { name: "Green" }))
    .not.toHaveFocus();
  await expect
    .element(page.getByRole("radio", { name: "Blue" }))
    .not.toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("radio", { name: "Red" })).toHaveFocus();
});

test("show error on blur", async () => {
  await userEvent.tab();
  await expect.element(page.getByRole("radio", { name: "Red" })).toHaveFocus();
  await expect
    .element(page.getByText("Please select a color."))
    .not.toBeInTheDocument();
  await tabToSubmit();
  await expect
    .element(page.getByText("Please select a color."))
    .toBeInTheDocument();
});

test("show error on submit", async () => {
  await expect
    .element(page.getByText("Please select a color."))
    .not.toBeInTheDocument();
  await page.getByRole("button", { name: "Submit" }).click();
  await expect
    .element(page.getByText("Please select a color."))
    .toBeInTheDocument();
});

test("focus on radio with error on submit", async () => {
  await page.getByRole("button", { name: "Submit" }).click();
  await expect.element(page.getByRole("radio", { name: "Red" })).toHaveFocus();
});

test("fix error on change", async () => {
  await userEvent.tab();
  await expect.element(page.getByRole("radio", { name: "Red" })).toHaveFocus();
  await tabToSubmit();
  await userEvent.tab({ shift: true });
  // Chromium enters the group at the last radio that had focus, or at the end
  // if React updated the radios since then, which depends on its version.
  await expect
    .poll(() =>
      page
        .getByRole("radio")
        .elements()
        .some((radio) => radio === document.activeElement),
    )
    .toBe(true);
  await expect
    .element(page.getByText("Please select a color."))
    .toBeInTheDocument();
  await userEvent.keyboard("{Space}");
  await expect
    .element(page.getByText("Please select a color."))
    .not.toBeInTheDocument();
});

test("submit form", async () => {
  using alert = spyOnAlert();
  await page.getByRole("radio", { name: "Green" }).click();
  await page.getByRole("button", { name: "Submit" }).click();
  expect(alert).toHaveBeenCalledWith(JSON.stringify({ color: "green" }));
});

test("reset form on submit", async () => {
  using alert = spyOnAlert();
  await userEvent.tab();
  await userEvent.keyboard("{Space}");
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(alert).toHaveBeenCalledTimes(1);
  await expect
    .element(page.getByRole("radio", { name: "Red" }))
    .not.toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Green" }))
    .not.toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Blue" }))
    .not.toBeChecked();
});
