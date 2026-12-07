import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("changes the units with the period", async () => {
  expect(q.text("980")).toBeInTheDocument();
  await click(q.radio("Week"));
  expect(q.text("12.4K")).toBeInTheDocument();
  await click(q.radio("Year"));
  expect(q.text("1.2M")).toBeInTheDocument();
});
