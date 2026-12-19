import { getHiddenText } from "#app/test-utils/marquee.ts";
import { withFramework } from "#app/test-utils/preview.ts";
import { hoverPastShowTimeout } from "#app/test-utils/tooltip.ts";

const ARCHIVED_NAME = "Archived project files from last year";
const CONTRACTS_NAME = "Signed contracts waiting for approval";
// "Notes from the quarterly planning meeting of the team", in Arabic.
const RTL_NAME = "ملاحظات اجتماع التخطيط الفصلي للفريق";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("keeps the text of a marquee still without a tooltip", async ({
    page,
    q,
  }) => {
    const button = q.button(ARCHIVED_NAME);
    const text = query(button).text(ARCHIVED_NAME);
    test.expect((await getHiddenText(text)).end).toBeGreaterThan(0);
    // A tooltip would start the text after its show timeout, which this
    // crosses.
    await hoverPastShowTimeout(page, button);
    test.expect((await getHiddenText(text)).start).toBeCloseTo(0, 0);
  });

  test("moves right-to-left text toward its start on the right", async ({
    page,
    q,
  }) => {
    const button = q.button(RTL_NAME);
    const text = query(button).text(RTL_NAME);
    const atRest = await getHiddenText(text);
    test.expect(atRest.start).toBeCloseTo(0, 0);
    test.expect(atRest.end).toBeGreaterThan(0);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end))
      .toBeLessThan(1);
    // The text moves to the right by the part that was hidden at its end. The
    // move is in whole pixels, and the text can rest a fraction of a pixel
    // inside its line, so the move counts from where the text rested.
    const atEnd = await getHiddenText(text);
    const moved = atEnd.start - atRest.start;
    test.expect(Math.abs(moved - atRest.end)).toBeLessThan(1);
    await test.expect(q.tooltip()).toHaveCount(0);
    await page.mouse.move(0, 0);
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeCloseTo(0, 0);
  });

  test("replaces the ellipsis with the end of the text while a marquee without a fade shows it", async ({
    page,
    q,
  }) => {
    const button = q.button(CONTRACTS_NAME);
    const text = query(button).text(CONTRACTS_NAME);
    // The text moves in a span, and the label around it cuts it off.
    const label = text.locator("xpath=..");
    const atRest = await getHiddenText(text);
    test.expect(atRest.end).toBeGreaterThan(0);
    await test.expect(label).toHaveCSS("text-overflow", "ellipsis");
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end))
      .toBeLessThan(1);
    // An ellipsis would hide the text, which moves as one inline block.
    await test.expect(label).toHaveCSS("text-overflow", "clip");
    await test.expect(q.tooltip()).toHaveCount(0);
    await page.mouse.move(0, 0);
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeCloseTo(0, 0);
    await test.expect(label).toHaveCSS("text-overflow", "ellipsis");
  });
});
