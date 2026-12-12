import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("toggles the pressed state on click", async () => {
  const repeat = q.button("Repeat");
  expect(q.button("Shuffle")).toHaveAttribute("aria-pressed", "true");
  expect(repeat).toHaveAttribute("aria-pressed", "false");
  await click(repeat);
  expect(repeat).toHaveAttribute("aria-pressed", "true");
  await click(repeat);
  expect(repeat).toHaveAttribute("aria-pressed", "false");
});
