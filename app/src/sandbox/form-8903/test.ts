import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

// https://github.com/ariakit/ariakit/issues/8903
test("confirming a removal after a reset keeps the array unchanged", async () => {
  await click(q.button("Add C"));
  await click(q.button("Remove C"));
  await click(q.button("Reset form"));
  expect(q.text(/^Tags:/)).toHaveTextContent('Tags: ["A","B"]');

  await click(q.button("Confirm removal"));
  expect(q.button.maybe("Confirm removal")).not.toBeInTheDocument();
  expect(q.text(/^Tags:/)).toHaveTextContent('Tags: ["A","B"]');
});
