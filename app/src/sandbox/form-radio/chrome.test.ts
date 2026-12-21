import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

function spyOnAlert() {
  return vi.spyOn(window, "alert").mockImplementation(() => {});
}

async function tabToSubmit() {
  await userEvent.tab();
  // Depending on how React updates the native inputs, Chromium can tab through
  // the unchecked radios individually or leave the group in one step.
  const green = page.getByRole("radio", { name: "Green" });
  const individualStops = document.activeElement === green.element();
  if (individualStops) {
    await userEvent.tab();
    await expect
      .element(page.getByRole("radio", { name: "Blue" }))
      .toHaveFocus();
    await userEvent.tab();
  }
  await expect
    .element(page.getByRole("button", { name: "Submit" }))
    .toHaveFocus();
  return page.getByRole("radio", { name: individualStops ? "Blue" : "Red" });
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
  const lastRadio = await tabToSubmit();
  await userEvent.tab({ shift: true });
  await expect.element(lastRadio).toHaveFocus();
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
