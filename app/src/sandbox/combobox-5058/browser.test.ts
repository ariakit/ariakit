import { assert, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/5058
test("submits every selected value", async () => {
  const combobox = page.getByRole("combobox", { name: "Favorite fruits" });
  await combobox.click();
  await page.getByRole("option", { name: "Apple" }).click();
  await page.getByRole("option", { name: "Orange" }).click();

  await expect.element(combobox).not.toHaveAttribute("name");
  const input = combobox.element();
  assert.instanceOf(input, HTMLInputElement);
  assert.isNotNull(input.form);
  expect(new FormData(input.form).getAll("fruits")).toEqual([
    "apple",
    "orange",
  ]);

  await combobox.fill("typed search");
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent('["apple","orange"]');
});

// https://github.com/ariakit/ariakit/issues/5058
test("does not submit an empty search value", async () => {
  await page.getByRole("button", { name: "Submit" }).click();
  await expect.element(page.getByRole("status")).toHaveTextContent("[]");
});

// https://github.com/ariakit/ariakit/pull/6795#discussion_r3623740406
test("submits selected values when composite is false", () => {
  const form = page
    .getByRole("form", { name: "Non-composite fruits" })
    .element();
  const input = page
    .getByRole("combobox", { name: "Non-composite fruits" })
    .element();
  assert.instanceOf(form, HTMLFormElement);
  assert.instanceOf(input, HTMLInputElement);

  expect(new FormData(form).getAll("non-composite-fruits")).toEqual(["apple"]);
  expect(input.form).toBe(form);
  expect(form.id).toBe("non-composite-form");
});

// https://github.com/ariakit/ariakit/pull/6795#discussion_r3625787623
test("omits aria-disabled selected values", async () => {
  const form = page.getByRole("form", { name: "Disabled fruits" }).element();
  assert.instanceOf(form, HTMLFormElement);

  await expect
    .element(page.getByRole("combobox", { name: "Disabled fruits" }))
    .toBeDisabled();
  expect(new FormData(form).getAll("disabled-fruits")).toEqual([]);
});

// https://github.com/ariakit/ariakit/pull/6795#discussion_r3623937766
test("preserves implicit submission with an explicit form", async () => {
  const form = page
    .getByRole("form", { name: "Non-composite fruits" })
    .element();
  assert.instanceOf(form, HTMLFormElement);
  let submitter: HTMLElement | null = null;
  form.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      submitter = event.submitter;
    },
    { once: true },
  );

  page
    .getByRole("combobox", { name: "Non-composite fruits" })
    .element()
    .focus();
  await userEvent.keyboard("{Enter}");

  expect(submitter).toBe(
    page.getByRole("button", { name: "Submit non-composite fruits" }).element(),
  );
});

// https://github.com/ariakit/ariakit/pull/6795#discussion_r3623740415
test("keeps selected values in sync after form reset", async () => {
  const combobox = page.getByRole("combobox", { name: "Favorite fruits" });
  await combobox.click();
  await page.getByRole("option", { name: "Apple" }).click();
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "Submit" }).click();

  await expect.element(page.getByRole("status")).toHaveTextContent('["apple"]');
});

test("preserves the name for a single selected value", async () => {
  await expect
    .element(page.getByRole("combobox", { name: "Single fruit" }))
    .toHaveAttribute("name", "single-fruit");
});
