import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("adds a task with Enter and keeps the focus in the field", async () => {
  const field = page.getByRole("textbox", { name: "New task" });
  await userEvent.type(field, "Buy stamps{Enter}");
  await expect
    .element(page.getByRole("checkbox", { name: "Buy stamps" }))
    .not.toBeChecked();
  await expect.element(field).toHaveValue("");
  await expect.element(field).toHaveFocus();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("4 left, 2 done");
});

test("skips an empty task", async () => {
  await page.getByRole("button", { name: "Add task" }).click();
  await expect.element(page.getByRole("checkbox")).toHaveLength(5);
});

test("clears the done tasks and brings them back", async () => {
  await page.getByText("Pick up the parcel").click();
  const status = page.getByRole("status");
  await expect.element(status).toHaveTextContent("2 left, 3 done");
  await page.getByRole("button", { name: "Clear done" }).click();
  await expect.element(page.getByRole("checkbox")).toHaveLength(2);
  const undo = page.getByRole("button", { name: "Undo" });
  await expect.element(undo).toHaveFocus();
  await undo.click();
  await expect.element(page.getByRole("checkbox")).toHaveLength(5);
  await expect.element(status).toHaveTextContent("2 left, 3 done");
});

test("keeps the button in its place while tasks come and go", async () => {
  const clear = page.getByRole("button", { name: "Clear done" });
  const { top } = clear.element().getBoundingClientRect();
  await userEvent.type(
    page.getByRole("textbox", { name: "New task" }),
    "Buy stamps{Enter}",
  );
  await expect.element(page.getByRole("checkbox")).toHaveLength(6);
  expect(clear.element().getBoundingClientRect().top).toBe(top);
  await clear.click();
  const undo = page.getByRole("button", { name: "Undo" });
  await expect.element(undo).toBeVisible();
  expect(undo.element().getBoundingClientRect().top).toBe(top);
});
