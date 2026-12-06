import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("runs an action from the buttons in the callout", async () => {
  const note = q.within(q.note());
  expect(note.button("Add payment method")).toBeInTheDocument();
  await click(note.button("Remind me tomorrow"));
  expect(q.status()).toHaveTextContent("We'll remind you tomorrow.");
});
