import { click, press, q } from "@ariakit/test";
import { expect, test } from "vitest";

// https://github.com/ariakit/ariakit/issues/8900
test("blurring on Enter never sends a rejected email", async () => {
  await click(q.textbox("Email"));
  await press.Enter();
  await expect.poll(q.text.lazy("Missing @")).toBeVisible();
  await expect
    .poll(q.status.lazy())
    .toHaveTextContent("Sent: nothing · Failed: 1 · Succeeded: 0");
});
