import { q } from "@ariakit/test";
import { expect, test } from "vitest";

test("keeps the full title and artist in the name of each button", () => {
  const queue = q.within(q.region("Up next"));
  expect(
    queue.button(
      "Everything We Left Behind in the Summer House by the Lake Lantern Coast and the Evening Choir",
    ),
  ).toBeInTheDocument();
  expect(
    queue.button(
      "A Slow Walk Home Through the Rain After the Last Train Juniper Street",
    ),
  ).toBeInTheDocument();
});
