import { q } from "@ariakit/test";
import { expect, test } from "vitest";

test("disables the booked slots and keeps their label", () => {
  expect(q.button("9:30 AM Unavailable")).toBeDisabled();
  expect(q.button("11:30 AM Unavailable")).toBeDisabled();
  expect(q.button("9:00 AM Available")).toBeEnabled();
});
