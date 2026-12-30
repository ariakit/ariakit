import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6307
test("a successful submit does not steal focus on later items changes", async () => {
  const email = page.getByRole("textbox", { name: "Email" });

  // 1. Submit with the email empty: the submission fails and the invalid email
  //    field is focused (correct autoFocusOnSubmit behavior).
  await page.getByRole("button", { name: "Save" }).click();
  await expect.element(email).toHaveFocus();
  await expect.element(email).toHaveAttribute("aria-invalid", "true");

  // 2. Type a valid value, wait for it to be accepted, then submit again. Wait
  //    for the successful submission to fully settle (with
  //    resetOnSubmit={false} the form keeps its values) before touching the
  //    form again.
  await userEvent.type(email, "jane");
  await expect.element(email).toHaveAttribute("aria-invalid", "false");
  await page.getByRole("button", { name: "Save" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Successful submissions: 1");

  // 3. Make the email invalid again without submitting.
  await userEvent.type(email, "{Backspace}{Backspace}{Backspace}{Backspace}");
  await expect.element(email).toHaveAttribute("aria-invalid", "true");

  // 4. Activate "Add nickname", mounting the optional field and changing the
  //    form items. Focus must stay on the button and must not be stolen by the
  //    invalid email field.
  await page.getByRole("button", { name: "Add nickname" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Nickname" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Add nickname" }))
    .toHaveFocus();
  await expect.element(email).not.toHaveFocus();
});
