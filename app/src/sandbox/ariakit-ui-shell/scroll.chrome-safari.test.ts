import { expect, test, beforeEach } from "vitest";
import { page, commands } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { selectScenario } from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

test("keeps the page still at the sidebar body's scroll limit", async () => {
  await selectScenario("parts");
  const body = page
    .getByRole("navigation", { name: "Part navigation" })
    .getByCss(".ui-shell-sidebar-body");
  body.element().scrollTo(0, body.element().scrollHeight);
  await expect
    .element(page.getByRole("link", { name: "Section 60" }))
    .toBeInViewport();
  await body.hover();
  await commands.wheel(0, 500);
  // The page would scroll with the wheel, before the next frames.
  await flushFrames(4);
  expect(window.scrollY).toBe(0);
});
