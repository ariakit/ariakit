import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("shows the section of the clicked tab", async () => {
  const nav = q.within(q.navigation("Settings"));
  expect(nav.link("General")).toHaveAttribute("aria-current", "page");
  expect(q.region("General")).toBeInTheDocument();
  await click(nav.link("Billing"));
  expect(nav.link("Billing")).toHaveAttribute("aria-current", "page");
  expect(nav.link("General")).not.toHaveAttribute("aria-current");
  expect(q.region("Billing")).toBeInTheDocument();
});
