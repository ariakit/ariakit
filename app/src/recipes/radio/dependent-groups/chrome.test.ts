import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names the status of each day and time in words", async () => {
  const days = page.getByRole("radiogroup", { name: "Day" });
  await expect
    .element(days.getByRole("radio", { name: "Tue 3 Nov 3 open" }))
    .toBeChecked();
  await expect
    .element(days.getByRole("radio", { name: "Thu 5 Nov Full" }))
    .toBeDisabled();
  const times = page.getByRole("radiogroup", {
    name: "Time on Tuesday, 3 November",
  });
  await expect
    .element(times)
    .toHaveAccessibleDescription("Times in São Paulo time (GMT−3)");
  await expect
    .element(times.getByRole("radio", { name: "10:30 Booked" }))
    .toBeDisabled();
});

test("books a time and clears it when the day changes", async () => {
  const days = page.getByRole("radiogroup", { name: "Day" });
  const times = page.getByRole("radiogroup", {
    name: "Time on Tuesday, 3 November",
  });
  await expect
    .element(page.getByRole("button", { name: "Pick a time" }))
    .toBeDisabled();
  await times.getByText("14:00").click();
  await expect
    .element(times.getByRole("radio", { name: "14:00" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("button", { name: "Book Tue 3 Nov at 14:00" }))
    .toBeEnabled();
  await days.getByText("Wed 4 Nov").click();
  const wednesday = page.getByRole("radiogroup", {
    name: "Time on Wednesday, 4 November",
  });
  await expect
    .element(wednesday.getByRole("radio", { name: "11:00" }))
    .not.toBeChecked();
  await expect
    .element(page.getByRole("button", { name: "Pick a time" }))
    .toBeDisabled();
});
