import { expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import type { Locator } from "vitest/browser";

// Firefox runs with hidden scrollbars in tests.
test("sets the width and the color of the scrollbar", async () => {
  const section = page.getByRole("article", { name: "Scrollbars" });
  await expect.element(section.getByRole("group")).toHaveLength(3);
  const getStyle = (name: string) =>
    getComputedStyle(section.getByRole("group", { name }).element());
  expect(getStyle("Default scrollbar").scrollbarWidth).toBe("auto");
  expect(getStyle("Thin scrollbar").scrollbarWidth).toBe("thin");
  expect(getStyle("No scrollbar").scrollbarWidth).toBe("none");
  expect(getStyle("Default scrollbar").scrollbarColor).not.toBe("auto");
});

// Firefox ignores the containment of a wheel that Playwright sends.
test("lets a vertical wheel over a sideways area scroll the page", async () => {
  await page.viewport(800, 300);
  const section = page.getByRole("article", { name: "Fades" });
  const scrollOver = async (area: Locator) => {
    await expect.element(area).toBeVisible();
    area.element().scrollIntoView({ block: "center" });
    await area.hover();
    const { scrollY } = window;
    await commands.wheel(0, 100);
    return scrollY;
  };
  const line = section.getByRole("group", { name: "Fading line", exact: true });
  const scrollY = await scrollOver(line);
  await expect.poll(() => window.scrollY).toBeGreaterThan(scrollY);
});
