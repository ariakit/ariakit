import { q } from "@ariakit/test";
import { expect, test } from "vitest";

test("keeps the full title in the name of each button", () => {
  const tabs = q.within(q.region("Open tabs"));
  expect(
    tabs.button(
      "Quarterly planning: goals, owners, and open questions for the team",
    ),
  ).toBeInTheDocument();
  expect(
    tabs.button(
      "Changelog draft for the new billing settings and invoices page",
    ),
  ).toBeInTheDocument();
});
