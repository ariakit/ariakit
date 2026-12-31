import { beforeAll, describe, expect, onTestFinished, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import {
  expectCorner,
  getDrawingValues,
} from "#app/test-utils/browser/drawing.ts";

const TAB_RADIUS = 12;

const list = page.getByRole("tablist", { name: "Section" });

function getScale() {
  const element = list.element();
  const { width } = element.getBoundingClientRect();
  return width / Number.parseFloat(getComputedStyle(element).width);
}

async function expectTab(name: string) {
  const tab = page.getByRole("tab", { name });
  await tab.click();
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  // The box ends its way at the tab.
  await expectCorner({
    element: () => tab.element(),
    radius: TAB_RADIUS,
    scale: getScale(),
    mark: "secondary",
  });
}

test("adds the padding of the list to the radius of the tabs", async () => {
  const slider = page.getByRole("slider", { name: "Padding of the tab list" });
  for (const padding of [0, 3, 12]) {
    slider.element().focus();
    await userEvent.keyboard(`{Home}${"{ArrowRight}".repeat(padding)}`);
    const radius = TAB_RADIUS + padding;
    await expect.poll(getDrawingValues).toEqual([`${radius}px`, "12px"]);
    await expect
      .poll(() => page.getByRole("figure").element().textContent)
      .toContain(`tab 12 + ${padding} = list ${radius}px`);
    await expectCorner({
      element: () => list.element(),
      radius,
      scale: getScale(),
      mark: "brand",
    });
  }
});

test("follows the box to the selected tab", async () => {
  await expectTab("Members");
  await expectTab("Activity");
  await expect.poll(getDrawingValues).toEqual(["16px", "12px"]);
});

test("keeps the radius of the tabs with a rounder theme", async () => {
  const root = document.documentElement;
  root.style.setProperty("--radius", "0.5em");
  onTestFinished(() => void root.style.removeProperty("--radius"));
  // The drawing measures on the next frame, and renders after it.
  await flushFrames(3);
  const tab = page.getByRole("tab", { name: "Overview" });
  await expect.element(list).toHaveStyle({ borderTopLeftRadius: "16px" });
  await expect.element(tab).toHaveStyle({ borderTopLeftRadius: "12px" });
  await expect.poll(getDrawingValues).toEqual(["16px", "12px"]);
});

// The glider stays off, and the tab paints the box.
describe("with reduced motion", () => {
  beforeAll(() => commands.emulateMedia({ reducedMotion: "reduce" }));

  test("marks the corner of the selected tab", async () => {
    await expectTab("Members");
    await expect.poll(getDrawingValues).toEqual(["16px", "12px"]);
  });
});
