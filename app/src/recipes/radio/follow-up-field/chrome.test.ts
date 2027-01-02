import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("asks about the checked reason and moves nothing", async () => {
  const field = page.getByRole("textbox");
  const { top } = field.element().getBoundingClientRect();
  await expect.element(field).toHaveAccessibleName("Anything we should know?");
  await page.getByText("It costs too much").click();
  await expect
    .element(field)
    .toHaveAccessibleName("What would be a fair price?");
  expect(field.element().getBoundingClientRect().top).toBe(top);
  // Focus stays on the radio, and Tab moves into the field next.
  await expect
    .element(page.getByRole("radio", { name: "It costs too much" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect.element(field).toHaveFocus();
});

test("keeps the field out of the radio group", async () => {
  const group = page.getByRole("radiogroup", { name: "Why are you leaving?" });
  await expect.element(group.getByRole("radio")).toHaveLength(4);
  await expect.element(group.getByRole("textbox")).toHaveLength(0);
});

test("keeps an answer for each reason", async () => {
  const field = page.getByRole("textbox");
  await page.getByText("Something is missing").click();
  await userEvent.type(field, "Shared folders");
  await page.getByText("Another reason").click();
  await expect.element(field).toHaveAccessibleName("What happened?");
  await expect.element(field).toHaveValue("");
  await page.getByText("Something is missing").click();
  await expect.element(field).toHaveValue("Shared folders");
});

test("keeps a text from before the first choice", async () => {
  const field = page.getByRole("textbox");
  await userEvent.type(field, "Great app, but I am moving on");
  await page.getByText("It costs too much").click();
  await expect
    .element(field)
    .toHaveAccessibleName("What would be a fair price?");
  await expect.element(field).toHaveValue("Great app, but I am moving on");
  // Each arrow key checks the next reason on the way to another one.
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.element(field).toHaveAccessibleName("Which app do you use?");
  await expect.element(field).toHaveValue("Great app, but I am moving on");
});
