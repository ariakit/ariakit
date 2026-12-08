// @vitest-environment node
import { expect, test } from "vitest";
import { supportsInert } from "./dom.ts";

test("supportsInert returns false without a DOM", () => {
  expect(supportsInert()).toBe(false);
});
