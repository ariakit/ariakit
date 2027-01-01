import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("marks the answers with words after a wrong check", async () => {
  const group = page.getByRole("radiogroup", {
    name: "Which planet has the longest day?",
  });
  const check = page.getByRole("button", { name: "Check" });
  await expect.element(check).toHaveAttribute("aria-disabled", "true");
  await group.getByText("Jupiter").click();
  await check.click();
  await expect
    .element(
      group.getByRole("radio", {
        name: "Jupiter Your answer",
      }),
    )
    .toBeDisabled();
  await expect
    .element(
      group.getByRole("radio", {
        name: "Venus Correct answer",
      }),
    )
    .toBeDisabled();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Not quite. Venus takes 243 Earth days to turn once.");
  await expect
    .element(page.getByRole("button", { name: "Try again" }))
    .toHaveFocus();
});

test("starts over and keeps focus on the button", async () => {
  const group = page.getByRole("radiogroup", {
    name: "Which planet has the longest day?",
  });
  await group.getByText("Venus").click();
  await page.getByRole("button", { name: "Check" }).click();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Correct. Venus takes 243 Earth days to turn once.");
  await page.getByRole("button", { name: "Try again" }).click();
  const check = page.getByRole("button", { name: "Check" });
  await expect.element(check).toHaveFocus();
  await expect.element(check).toHaveAttribute("aria-disabled", "true");
  await expect.element(page.getByRole("status")).toBeEmptyDOMElement();
  await expect
    .element(group.getByRole("radio", { name: "Venus" }))
    .not.toBeChecked();
  await expect
    .element(group.getByRole("radio", { name: "Venus" }))
    .toBeEnabled();
});

test("moves nothing when the feedback shows", async () => {
  const button = page.getByRole("button", { name: "Check" });
  const box = button.element().getBoundingClientRect();
  await page.getByText("Mars").click();
  await button.click();
  const retry = page.getByRole("button", { name: "Try again" });
  await expect.element(retry).toBeVisible();
  const retryBox = retry.element().getBoundingClientRect();
  expect(retryBox.top).toBe(box.top);
  expect(retryBox.right).toBe(box.right);
});

test("keeps the height of a narrow card when the feedback shows", async () => {
  const card = page.getByRole("region", { name: "Planets quiz" }).element();
  // On a phone, the feedback needs a third line next to the button.
  card.parentElement?.style.setProperty("width", "363px");
  const { width, height } = card.getBoundingClientRect();
  expect(width).toBe(363);
  await page.getByText("Mars").click();
  await page.getByRole("button", { name: "Check" }).click();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Not quite.");
  expect(card.getBoundingClientRect().height).toBe(height);
});
