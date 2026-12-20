import { expect, test } from "vitest";
import { page } from "vitest/browser";

const LONG_TITLE =
  "Quarterly planning: goals, owners, and open questions for the team";

test("fades the end of a title only while the label cuts it off", async () => {
  const longLabel = page.getByText(LONG_TITLE);
  const shortLabel = page.getByText("Inbox");
  await expect.element(longLabel).toHaveStyle("text-overflow: clip");
  await expect
    .poll(() =>
      getComputedStyle(longLabel.element()).getPropertyValue("mask-image"),
    )
    .toMatch(/linear-gradient/);
  // A fade on text that fits would hide its last letters.
  await expect.element(shortLabel).toHaveStyle("mask-image: none");
  // The resize handle is native, so the test sets the width that dragging the
  // handle sets.
  page.getByRole("region", { name: "Open tabs" }).element().style.width =
    "60rem";
  await expect.element(longLabel).toHaveStyle("mask-image: none");
});

test("fades no more of a title than the label cuts off", async () => {
  const region = page.getByRole("region", { name: "Open tabs" });
  const label = page.getByText(LONG_TITLE);
  const getOverflow = () =>
    label.element().scrollWidth - label.element().clientWidth;
  const overflow = getOverflow();
  // The resize handle is native, so the test sets the width that dragging the
  // handle sets: one where the label cuts off only a few pixels.
  const element = region.element();
  const width = element.getBoundingClientRect().width;
  element.style.width = `${width + overflow - 4}px`;
  await expect.poll(getOverflow).toBeLessThan(8);
  const smallOverflow = getOverflow();
  expect(smallOverflow).toBeGreaterThan(0);
  // The usual fade is two letters wide, which would hide letters that show.
  // Browsers write the end of the fade in either order.
  await expect
    .poll(() =>
      getComputedStyle(label.element()).getPropertyValue("mask-image"),
    )
    .toMatch(
      new RegExp(
        `calc\\(100% - ${smallOverflow}px\\)|calc\\(-${smallOverflow}px \\+ 100%\\)`,
      ),
    );
});

test("still shows the full title in a tooltip while it is cut off", async () => {
  page.getByRole("button", { name: LONG_TITLE }).element().focus();
  await expect
    .element(page.getByRole("tooltip", { name: LONG_TITLE }))
    .toBeVisible();
});
