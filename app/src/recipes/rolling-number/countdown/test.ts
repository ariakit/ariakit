import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("starts, pauses, and resets the timer", async () => {
  expect(q.timer("Focus break")).toHaveTextContent("02:00");
  await click(q.button("Start"));
  expect(q.button("Pause")).toBeInTheDocument();
  await click(q.button("Pause"));
  await click(q.button("Reset"));
  expect(q.button("Start")).toBeInTheDocument();
  expect(q.timer("Focus break")).toHaveTextContent("02:00");
});
