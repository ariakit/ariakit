import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

for (const [label, timing] of [
  ["Name", "sync"],
  ["Email", "async"],
] as const) {
  test(`validation on ${timing} input`, async () => {
    const field = page.getByRole("textbox", { name: label });
    await field.click();
    const input = field.element();
    if (!(input instanceof HTMLInputElement)) {
      throw new Error("Missing form input");
    }
    const error = page.getByText(
      `${input.validationMessage} - Field 1 - Field 2 - Abstract Form - Form`,
    );
    await expect.element(error).not.toBeInTheDocument();
    await userEvent.tab();
    await expect.element(error).toBeVisible();
  });
}

test("submit", async () => {
  const errors = page.getByText(
    "Field - Abstract Form 1 - Abstract Form 2 - Form 1 - Form 2",
  );
  await expect.element(errors).toHaveLength(0);
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(errors).toHaveLength(2);
});
