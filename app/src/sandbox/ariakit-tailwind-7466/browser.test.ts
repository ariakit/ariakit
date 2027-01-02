import { expect, test, beforeEach, describe } from "vitest";
import { page, userEvent, commands } from "vitest/browser";

const groupTitles = [
  "Applied",
  "Border 1",
  "Border 2",
  "Border 4",
  "Border 8",
  "Border 3",
  "Ring 2",
  "Fractional ring",
  "Adaptive 2",
  "RTL",
  "Vertical",
  "Vertical ring",
  "No edge",
  "Shadow without edge",
];

// Cover each color scheme and contrast once. Visual tests in Chrome cover the
// other combinations.
for (const [colorScheme, contrast] of [
  ["light", "no-preference"],
  ["dark", "more"],
] as const) {
  describe(colorScheme, () => {
    beforeEach(() => commands.emulateMedia({ colorScheme, contrast }));

    // https://github.com/ariakit/ariakit/issues/7466
    // This test checks 42 hover interactions, which can take 25 s in Firefox.
    test(
      `groups keep their geometry through hover (${colorScheme}, ${contrast})`,
      { timeout: 90_000 },
      async () => {
        for (const title of groupTitles) {
          await page.mark(title, async () => {
            const group = page.getByRole("group", { name: title });
            // Move the pointer away so the previous group's hover cannot affect
            // this one.
            await userEvent.pointer({ coords: { x: 0, y: 0 } });
            for (const label of ["Day", "Week", "Month"]) {
              const item = group.getByRole("button", { name: label });
              item
                .element()
                .scrollIntoView({ block: "nearest", inline: "nearest" });
              const geometry = () => {
                const box = item.element().getBoundingClientRect();
                return {
                  x: box.x + window.scrollX,
                  y: box.y + window.scrollY,
                  width: box.width,
                  height: box.height,
                };
              };
              const before = geometry();
              await item.hover();
              expect.soft(getComputedStyle(item.element()).zIndex).toBe("1");
              expect.soft(geometry()).toEqual(before);
            }
          });
        }
      },
    );
  });
}

// https://github.com/ariakit/ariakit/issues/7466
test("joins fractional outside rings", async () => {
  const group = page.getByRole("group", { name: "Fractional ring" });
  const day = group.getByRole("button", { name: "Day" });
  const week = group.getByRole("button", { name: "Week" });
  await expect.element(day).toBeVisible();
  const end = day.element().getBoundingClientRect().right;
  const start = week.element().getBoundingClientRect().left;
  expect(start - end).toBe(0.5);
  await expect
    .poll(() => getComputedStyle(week.element()).getPropertyValue("box-shadow"))
    .toMatch(/0px 0px 0px 0\.5px/);
});
