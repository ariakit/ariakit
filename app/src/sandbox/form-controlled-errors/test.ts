import { click, q, type } from "@ariakit/test";
import { expect, test } from "vitest";

// The React 18 suite covers the failure. React 19 renders the controlled errors
// before the validator runs.
test("autosave does not submit an email whose error is already visible", async () => {
  await click(q.textbox("Email"));
  await type("invalid");
  // FormError shows the message only after the field is touched.
  await click(document.body);
  await expect.poll(q.text.lazy("Enter a valid email")).toBeVisible();

  await expect
    .poll(() => q.text(/^Saved email:/).textContent)
    .toBe("Saved email: none | Succeeded: 0 | Failed: 1");
  expect(q.text("Enter a valid email")).toBeVisible();
});

test("autosave does not submit a username whose error is already visible", async () => {
  await click(q.textbox("Username"));
  await type("marta");
  await expect.poll(q.text.lazy("Username is taken")).toBeVisible();

  await expect
    .poll(() => q.text(/^Saved username:/).textContent)
    .toBe("Saved username: none | Succeeded: 0 | Failed: 1");
  expect(q.text("Username is taken")).toBeVisible();
});
