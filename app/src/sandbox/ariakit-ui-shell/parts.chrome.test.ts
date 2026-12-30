import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { selectScenario } from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

beforeEach(async () => {
  await selectScenario("parts");
});

test("keeps the introduction and local header in one main landmark", async () => {
  await expect.element(page.getByRole("main")).toHaveLength(1);
  await expect
    .element(page.getByRole("main").getByCss("h1"))
    .toHaveTextContent("Explicit shell parts");
  await expect
    .element(page.getByRole("main").getByCss(":scope > header"))
    .toHaveTextContent("Page actions");
  await expect.element(page.getByRole("banner")).toHaveLength(1);
  await expect.element(page.getByRole("contentinfo")).toHaveLength(0);
  await expect
    .element(page.getByRole("main"))
    .toHaveStyle("container-type: normal");
  await expect.element(page.getByRole("main")).toHaveStyle("overflow: visible");
  await expect
    .poll(() =>
      getComputedStyle(
        page.getByCss(".ui-shell-main").first().element(),
      ).getPropertyValue("grid-template-rows"),
    )
    .toMatch(/subgrid/);
});

test("preserves local percentage and length maximum widths", async () => {
  const intro = page.getByCss(".ui-shell-main-intro");
  const width = getBox(intro).width;
  const cases = [
    ["50%", width / 2],
    ["calc(100% - 10rem)", width - 160],
    ["min(40rem, 80%)", Math.min(640, width * 0.8)],
    ["20rem", 320],
  ] as const;
  for (const [value, expected] of cases) {
    await page
      .getByRole("combobox", { name: "Intro maximum width" })
      .selectOptions(value);
    await expect
      .poll(
        () =>
          getBox(page.getByRole("heading", { name: "Explicit shell parts" }))
            .width,
      )
      .toBeCloseTo(expected, 0);
    expect(
      getBox(page.getByRole("region", { name: "Main content" })).width,
    ).toBeCloseTo(480, 0);
    expect(
      getBox(page.getByCss('[aria-label="Main actions"]')).width,
    ).toBeCloseTo(480, 0);
  }
});
