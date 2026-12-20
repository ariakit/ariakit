import { click, press, q } from "@ariakit/test";
import { expect, test } from "vitest";

// https://github.com/ariakit/ariakit/issues/8900
test("does not submit a rejected email when a blur check overlaps the submission", async () => {
  await click(q.textbox("Email"));
  await press.Enter();

  await expect
    .poll(() => q.text(/^Sent:/).textContent)
    .toBe("Sent: none | Succeeded: 0 | Failed: 1");
  // The check on blur can clear the error and show it again with its reply.
  await expect
    .poll(q.text.lazy("Enter a valid email"), { timeout: 2000 })
    .toBeVisible();
});
