import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("button receives focus on click", async () => {
  const button = page.getByRole("button", { name: "Button" });
  await button.click();
  await expect.element(button).toHaveFocus();
});

test("checkbox receives focus on click", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Checkbox" });
  await checkbox.click();
  await expect.element(checkbox).toHaveFocus();
});

test("radio receives focus on click", async () => {
  const radio = page.getByRole("radio", { name: "Radio A" });
  await radio.click();
  await expect.element(radio).toHaveFocus();
});

test("checkbox receives focus on label click", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Checkbox" });
  await page.getByText("Checkbox").click();
  await expect.element(checkbox).toHaveFocus();
});

test("radio receives focus on label click", async () => {
  const radio = page.getByRole("radio", { name: "Radio A" });
  await page.getByText("Radio A").click();
  await expect.element(radio).toHaveFocus();
});

test("submit input receives focus on click", async () => {
  const submit = page.getByRole("button", { name: "Submit" });
  await submit.click();
  await expect.element(submit).toHaveFocus();
});

test("wrapped checkbox receives focus on click", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Wrapped" });
  await checkbox.click();
  await expect.element(checkbox).toHaveFocus();
});

test("wrapped checkbox receives focus on label click", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Wrapped" });
  await page.getByText("Wrapped").click();
  await expect.element(checkbox).toHaveFocus();
});
