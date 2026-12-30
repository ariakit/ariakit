import { expect, test, beforeEach } from "vitest";
import { page, commands } from "vitest/browser";
import { selectScenario } from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

test("continues scrolling the page at the sidebar body's scroll limit", async () => {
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
  await expect.poll(() => window.scrollY).toBeGreaterThan(0);
});
