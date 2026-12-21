import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("moves focus into the next question and back to the answer", async () => {
  await expect
    .element(page.getByRole("button", { name: "Next" }))
    .toBeDisabled();
  await page.getByText("React").click();
  await expect
    .element(page.getByRole("radio", { name: "React Recommended" }))
    .toBeChecked();
  await page.getByRole("button", { name: "Next" }).click();
  const server = page.getByRole("radio", { name: "On the server Recommended" });
  await expect.element(server).toHaveFocus();
  await expect.element(server).not.toBeChecked();
  await page.getByRole("button", { name: "Back" }).click();
  await expect
    .element(page.getByRole("radio", { name: "React Recommended" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("radio", { name: "React Recommended" }))
    .toBeChecked();
});

test("clears the answer to the current question", async () => {
  await page.getByText("Solid").click();
  await expect
    .element(page.getByRole("radio", { name: "Solid" }))
    .toBeChecked();
  const clear = page.getByRole("button", { name: "Clear" });
  await clear.click();
  await expect
    .element(page.getByRole("radio", { name: "Solid" }))
    .not.toBeChecked();
  await expect
    .element(page.getByRole("button", { name: "Next" }))
    .toBeDisabled();
  await expect.element(clear).toHaveAttribute("aria-disabled", "true");
  await expect.element(clear).toHaveFocus();
});

test("sends the answers as a reply and changes them", async () => {
  await page.getByText("React").click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByText("At build time").click();
  await page.getByRole("button", { name: "Send answers" }).click();
  await expect.element(page.getByText("React, At build time")).toBeVisible();
  const change = page.getByRole("button", { name: "Change answers" });
  await expect.element(change).toHaveFocus();
  await change.click();
  await expect
    .element(page.getByRole("radio", { name: "React Recommended" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("radio", { name: "React Recommended" }))
    .toBeChecked();
});
