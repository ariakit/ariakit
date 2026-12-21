import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("disables the booked slots and keeps their label", async () => {
  await expect
    .element(page.getByRole("button", { name: "9:30 AM Unavailable" }))
    .toBeDisabled();
  await expect
    .element(page.getByRole("button", { name: "11:30 AM Unavailable" }))
    .toBeDisabled();
  await expect
    .element(page.getByRole("button", { name: "9:00 AM Available" }))
    .toBeEnabled();
});
