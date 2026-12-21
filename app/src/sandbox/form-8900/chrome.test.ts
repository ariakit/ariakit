import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/8900
test("does not submit a rejected email when a blur check overlaps the submission", async () => {
  await page.getByRole("textbox", { name: "Email" }).click();
  await userEvent.keyboard("{Enter}");

  await expect
    .element(page.getByText(/^Sent:/))
    .toHaveTextContent("Sent: none | Succeeded: 0 | Failed: 1");
  // The check on blur can clear the error and show it again with its reply.
  await expect.element(page.getByText("Enter a valid email")).toBeVisible();
});
