import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("keeps the values of each form when the tab changes", async () => {
  await page
    .getByRole("tabpanel", { name: "Sign in" })
    .getByRole("textbox", { name: "Email" })
    .fill("sam@example.com");
  await page.getByRole("tab", { name: "Sign up" }).click();
  const signUp = page.getByRole("tabpanel", { name: "Sign up" });
  await signUp.getByRole("textbox", { name: "Name" }).fill("Sam");
  await expect
    .element(signUp.getByRole("textbox", { name: "Email" }))
    .toHaveValue("");

  await page.getByRole("tab", { name: "Sign in" }).click();
  await expect
    .element(
      page
        .getByRole("tabpanel", { name: "Sign in" })
        .getByRole("textbox", { name: "Email" }),
    )
    .toHaveValue("sam@example.com");
  await page.getByRole("tab", { name: "Sign up" }).click();
  await expect
    .element(signUp.getByRole("textbox", { name: "Name" }))
    .toHaveValue("Sam");
  await expect
    .element(signUp.getByRole("textbox", { name: "Email" }))
    .toHaveValue("");
});

test("gives both tabs the same width", () => {
  const signInBox = getBox(page.getByRole("tab", { name: "Sign in" }));
  const signUpBox = getBox(page.getByRole("tab", { name: "Sign up" }));
  expect(signInBox.width).toBeCloseTo(signUpBox.width, 0);
});
