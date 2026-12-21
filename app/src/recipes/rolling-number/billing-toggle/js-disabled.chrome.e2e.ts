import { withFramework } from "#app/test-utils/preview.ts";
import { getShownDigits, pauseRolls } from "#app/test-utils/rolling-number.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  test("rolls the prices before the page hydrates", async ({ page }) => {
    const prices = page.locator(".ui-rolling-number");
    const [starter, team] = await prices.all();
    if (!starter || !team) throw new Error("The example has two prices");
    // The hidden text layer of each price is not in the inner text.
    await test
      .expect(prices)
      .toHaveText(["$15", "$35"], { useInnerText: true });
    test.expect(await getShownDigits(starter)).toBe("15");
    test.expect(await getShownDigits(team)).toBe("35");
    // The badge covers the middle of the segment, so the click goes near its
    // start, on the text.
    const yearly = page.getByRole("radio", {
      name: "Yearly Save 20%",
      exact: true,
    });
    const box = await yearly.boundingBox();
    await yearly.click({ position: { x: 16, y: (box?.height ?? 0) / 2 } });
    await test
      .expect(prices)
      .toHaveText(["$12", "$28"], { useInnerText: true });
    // The ones of the Starter price, and both digits of the Team price.
    test.expect(await pauseRolls(page.locator("ul"), 1)).toBe(3);
    test.expect(await getShownDigits(starter)).toBe("12");
    test.expect(await getShownDigits(team)).toBe("28");
  });
});
