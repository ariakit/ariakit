import { expectHovered } from "#app/test-utils/ariakit-ui.ts";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  // https://github.com/ariakit/ariakit/issues/8713
  test("gives the space beside the round ends of two links to the links", async ({
    page,
    q,
  }) => {
    const nav = query(q.navigation("Feed"));
    const forYou = nav.link("For you");
    const following = nav.link("Following");
    await following.scrollIntoViewIfNeeded();
    const [a, b] = await Promise.all([
      forYou.boundingBox(),
      following.boundingBox(),
    ]);
    if (!a || !b) {
      throw new Error("A link has no box");
    }
    // Near the top and the bottom of the row, a point 1px inside the end of a
    // pill is outside its round end, where the pointer would hit the
    // navigation. Engines can round a fractional point, so each point is on a
    // whole pixel.
    const end = Math.floor(a.x + a.width) - 1;
    const start = Math.ceil(b.x) + 1;
    const top = Math.ceil(a.y) + 2;
    const bottom = Math.floor(a.y + a.height) - 2;
    for (const y of [top, bottom]) {
      await page.mouse.move(end, y);
      await expectHovered(forYou);
      await page.mouse.move(start, y);
      await expectHovered(following);
    }
    await page.mouse.click(start, top);
    await test.expect(following).toHaveAttribute("aria-current", "page");
    // A pointer can't sweep every point in a test, so a hit test checks that
    // each whole-pixel point across the round ends of each pair of links hits
    // one of the two links. The end of a link can fall between two pixels,
    // which the points above may miss. The role query leaves out the copies of
    // the links that the Glider shows in its hidden layers while it travels.
    // They take no pointer, so a point on one of them hits a real link.
    const links = nav.link();
    await test.expect(links).toHaveCount(3);
    const missed = await links.evaluateAll((elements) => {
      const points: string[] = [];
      for (let i = 1; i < elements.length; i++) {
        const before = elements[i - 1];
        const after = elements[i];
        if (!before || !after) continue;
        const first = before.getBoundingClientRect();
        const next = after.getBoundingClientRect();
        const from = Math.ceil(first.right - first.height / 2);
        const to = Math.floor(next.left + next.height / 2);
        for (let x = from; x <= to; x++) {
          for (let y = Math.ceil(first.top); y < first.bottom; y++) {
            const link = document.elementFromPoint(x, y)?.closest("a");
            if (link === before) continue;
            if (link === after) continue;
            points.push(`${x},${y}`);
          }
        }
      }
      return points;
    });
    test.expect(missed).toEqual([]);
  });
});
