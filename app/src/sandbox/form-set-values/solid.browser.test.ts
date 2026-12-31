import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("restores a proposed edit and follows the next nested field after approval", async () => {
  const first = page.getByRole("textbox", { name: "First name" });
  const current = page.getByRole("status", { name: "Current name" });
  await first.fill("Grace");
  const apply = page.getByRole("button", { name: "Apply Grace Lovelace" });
  await expect.element(apply).toBeVisible();
  await expect.element(first).toHaveValue("Ada");
  await expect.element(current).toHaveTextContent("Ada");

  await apply.click();
  const last = page.getByRole("textbox", { name: "Last name" });
  await expect.element(last).toHaveAttribute("name", "user.last");
  await expect.element(last).toHaveValue("Lovelace");
  await expect.element(current).toHaveTextContent("Lovelace");
  await expect
    .element(page.getByRole("status", { name: "Greeting" }))
    .toHaveTextContent("Hello, Grace");
});

test("restores both radios after a rejected booking and resets accepted changes", async () => {
  const guest = page.getByRole("checkbox", { name: "Add a guest" });
  const seats = page.getByRole("radiogroup", { name: "Seats" });
  const one = seats.getByRole("radio", { name: "One seat" });
  const two = seats.getByRole("radio", { name: "Two seats" });

  await two.click();
  await expect
    .element(page.getByText("Add a guest to reserve two seats"))
    .toBeVisible();
  await expect.element(one).toBeChecked();
  await expect.element(two).not.toBeChecked();

  await guest.click();
  await two.click();
  await expect.element(guest).toBeChecked();
  await expect.element(two).toBeChecked();
  await expect.element(one).not.toBeChecked();

  await page.getByRole("button", { name: "Reset booking" }).click();
  await expect.element(guest).not.toBeChecked();
  await expect.element(one).toBeChecked();
  await expect.element(two).not.toBeChecked();
});
