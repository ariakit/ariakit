import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("selects basic radios by click", async () => {
  const apple = page.getByRole("radio", { name: "Basic apple" });
  const orange = page.getByRole("radio", { name: "Basic orange" });
  const watermelon = page.getByRole("radio", { name: "Basic watermelon" });
  await expect.element(apple).toHaveAttribute("aria-checked", "false");
  await expect.element(orange).toHaveAttribute("aria-checked", "false");
  await expect.element(watermelon).toHaveAttribute("aria-checked", "false");

  await apple.click();
  await expect.element(apple).toBeChecked();
  await expect.element(orange).not.toBeChecked();
  await expect.element(watermelon).not.toBeChecked();

  await watermelon.click();
  await expect.element(apple).not.toBeChecked();
  await expect.element(watermelon).toBeChecked();
});

test("focuses and selects the first radio with Tab and Space", async () => {
  const apple = page.getByRole("radio", { name: "Basic apple" });
  await userEvent.tab();
  await expect.element(apple).toHaveFocus();
  await expect.element(apple).not.toBeChecked();
  await userEvent.keyboard("{Space}");
  await expect.element(apple).toHaveFocus();
  await expect.element(apple).toBeChecked();
});

for (const key of ["ArrowRight", "ArrowDown"] as const) {
  test(`moves forward with ${key}`, async () => {
    await userEvent.tab();
    await userEvent.keyboard(`{${key}}`);
    await expect
      .element(page.getByRole("radio", { name: "Basic orange" }))
      .toHaveFocus();
    await expect
      .element(page.getByRole("radio", { name: "Basic orange" }))
      .toBeChecked();
    await userEvent.keyboard(`{${key}}`);
    await expect
      .element(page.getByRole("radio", { name: "Basic orange" }))
      .not.toBeChecked();
    await expect
      .element(page.getByRole("radio", { name: "Basic watermelon" }))
      .toHaveFocus();
    await expect
      .element(page.getByRole("radio", { name: "Basic watermelon" }))
      .toBeChecked();
  });
}

for (const key of ["ArrowLeft", "ArrowUp"] as const) {
  test(`moves backward and wraps with ${key}`, async () => {
    await userEvent.tab();
    await userEvent.keyboard(`{${key}}`);
    await expect
      .element(page.getByRole("radio", { name: "Basic watermelon" }))
      .toHaveFocus();
    await expect
      .element(page.getByRole("radio", { name: "Basic watermelon" }))
      .toBeChecked();
    await userEvent.keyboard(`{${key}}`);
    await expect
      .element(page.getByRole("radio", { name: "Basic watermelon" }))
      .not.toBeChecked();
    await expect
      .element(page.getByRole("radio", { name: "Basic orange" }))
      .toHaveFocus();
    await expect
      .element(page.getByRole("radio", { name: "Basic orange" }))
      .toBeChecked();
  });
}

test("uses the checked default radio as the group tab stop", async () => {
  await expect
    .element(page.getByRole("radio", { name: "Default apple" }))
    .not.toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Default orange" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Default watermelon" }))
    .not.toBeChecked();

  await userEvent.tab();
  await userEvent.tab();
  await expect
    .element(page.getByRole("radio", { name: "Default orange" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("radio", { name: "Default watermelon" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("radio", { name: "Default watermelon" }))
    .toBeChecked();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("radio", { name: "Default apple" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("radio", { name: "Default apple" }))
    .toBeChecked();
});

test("does not change an already checked custom radio", async () => {
  await page.getByRole("radio", { name: "Custom apple" }).click();
  await expect
    .element(page.getByRole("status", { name: "Custom change count" }))
    .toHaveTextContent("1");
  await page.getByRole("radio", { name: "Custom apple" }).click();
  await expect
    .element(page.getByRole("status", { name: "Custom change count" }))
    .toHaveTextContent("1");
});

// https://github.com/ariakit/ariakit/issues/7898
test("selects a custom radio after the owner resets checked", async () => {
  await page.getByRole("radio", { name: "Controlled orange" }).click();
  await expect
    .element(page.getByRole("status", { name: "Controlled change count" }))
    .toHaveTextContent("1");
  await page.getByRole("button", { name: "Reset controlled radios" }).click();
  await expect
    .element(page.getByRole("radio", { name: "Controlled apple" }))
    .toBeChecked();
  await page.getByRole("radio", { name: "Controlled orange" }).click();
  await expect
    .element(page.getByRole("radio", { name: "Controlled orange" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("status", { name: "Controlled change count" }))
    .toHaveTextContent("2");
});

// https://github.com/ariakit/ariakit/issues/7898
test("does not change an already checked controlled custom radio", async () => {
  await page.getByRole("radio", { name: "Controlled orange" }).click();
  await expect
    .element(page.getByRole("status", { name: "Controlled change count" }))
    .toHaveTextContent("1");
  await page.getByRole("radio", { name: "Controlled orange" }).click();
  await expect
    .element(page.getByRole("radio", { name: "Controlled orange" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("status", { name: "Controlled change count" }))
    .toHaveTextContent("1");
});
