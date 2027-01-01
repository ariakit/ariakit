import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("asks for one of the options on submit", async () => {
  const group = page.getByRole("radiogroup", { name: "Favorite color" });
  const red = group.getByRole("radio", { name: "Red" });
  const error = page.getByRole("alert");
  await expect.element(red).not.toBeChecked();
  await page.getByRole("button", { name: "Send" }).click();
  await expect.element(error).toMatchTextContent(/select one/);
  await red.click();
  await expect.element(red).toBeChecked();
  await expect.element(error).toHaveTextContent("");
});
