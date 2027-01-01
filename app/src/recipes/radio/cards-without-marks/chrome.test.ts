import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each rating with its word", async () => {
  const group = page.getByRole("radiogroup", {
    name: "How was the support you got?",
  });
  await expect
    .element(group.getByRole("radio", { name: "Good" }))
    .toBeChecked();
  for (const name of ["Terrible", "Bad", "Okay", "Great"]) {
    await expect.element(group.getByRole("radio", { name })).not.toBeChecked();
  }
  await group.getByText("Great").click();
  await expect
    .element(group.getByRole("radio", { name: "Great" }))
    .toBeChecked();
});

test("clears the rating and keeps the focus on the button", async () => {
  const clear = page.getByRole("button", { name: "Clear" });
  await clear.click();
  await expect
    .element(page.getByRole("radio", { name: "Good" }))
    .not.toBeChecked();
  await expect.element(clear).toHaveFocus();
  await expect.element(clear).toHaveAttribute("aria-disabled", "true");
  await expect
    .element(page.getByRole("button", { name: "Send feedback" }))
    .toHaveAttribute("aria-disabled", "true");
});

test("fills the row with the five ratings", async () => {
  const group = page.getByRole("radiogroup").element();
  const cards = Array.from(group.querySelectorAll("label"), (card) =>
    card.getBoundingClientRect(),
  );
  expect(cards).toHaveLength(5);
  const grid = group.querySelector("label")?.parentElement;
  const gridRight = grid?.getBoundingClientRect().right;
  expect(new Set(cards.map((card) => card.top)).size).toBe(1);
  expect(cards.at(-1)?.right).toBeCloseTo(gridRight ?? 0, 0);
});
