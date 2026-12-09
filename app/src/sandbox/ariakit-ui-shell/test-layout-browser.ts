import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import {
  expectCentered,
  getBox,
  getSidebar,
  selectScenario,
} from "./test-helpers.ts";

withFramework(import.meta.dirname, async ({ test, query }) => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async ({ q }) => {
    await selectScenario(q, "geometry");
  });

  // https://github.com/ariakit/ariakit/issues/7532
  test("starts contents below the intro and sticks its body under the header", async ({
    page,
    q,
  }) => {
    await q.button("Toggle layout navigation").click();
    await q.button("Toggle layout contents").click();
    const start = getSidebar(q, "Layout navigation");
    const end = getSidebar(q, "Layout contents");
    const intro = page.locator('[aria-label="Page introduction"]');
    expect((await getBox(start)).y).toBeCloseTo((await getBox(intro)).y, 0);
    expect((await getBox(end)).y).toBeCloseTo(
      (await getBox(q.main().locator(":scope > .ui-shell-main-body"))).y,
      0,
    );
    expect((await getBox(end)).y).toBeGreaterThan((await getBox(intro)).y);
    const introBox = await getBox(intro);
    expect(introBox.x + introBox.width).toBeCloseTo(1440, 0);
    await page.evaluate(() => window.scrollTo(0, 500));
    // The header's 2px border adds to its 64px.
    await expect
      .poll(async () => (await getBox(q.navigation("Layout contents"))).y)
      .toBeCloseTo(66, 0);
    await expect(page.locator(".ui-shell")).toHaveCSS("overflow-x", "visible");
    await expect(q.main()).toHaveCSS("overflow-x", "visible");
    await expect(q.main().locator(":scope > .ui-shell-main-body")).toHaveCSS(
      "overflow-x",
      "clip",
    );
    await expect(intro).toHaveCSS("overflow-x", "clip");
  });

  for (const width of [1440, 560]) {
    // https://github.com/ariakit/ariakit/issues/7532
    test(`places plain children across their band and explicit content in the centered column at ${width}px without a wide table shrinking the content`, async ({
      page,
      q,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const content = await getBox(q.main().locator("#layout-content"));
      const bands = [];
      for (const name of ["Popout", "Feature", "Wide", "Full"]) {
        const band = page.locator(`[aria-label="${name} band"]`);
        const text = await getBox(
          query(band).text(`${name} text`, { exact: true }),
        );
        const bandBox = await getBox(band);
        expect(text.x).toBeCloseTo(bandBox.x, 0);
        expect(text.width).toBeCloseTo(bandBox.width, 0);
        const centeredText = await getBox(
          query(band).text(`Content inside ${name.toLowerCase()}`, {
            exact: true,
          }),
        );
        expect(centeredText.x).toBeCloseTo(content.x, 0);
        expect(centeredText.width).toBeCloseTo(content.width, 0);
        await expect(band).toHaveCSS("padding-left", "0px");
        await expect(band).toHaveCSS("container-type", "normal");
        bands.push(await getBox(band));
      }
      const [popout, feature, wide, full] = bands;
      if (!popout || !feature || !wide || !full) {
        throw new Error("Missing main band");
      }
      expect(popout.width).toBeGreaterThanOrEqual(content.width);
      expect(feature.width).toBeGreaterThanOrEqual(popout.width);
      expect(full.width).toBeCloseTo(
        (await getBox(q.main().locator(":scope > .ui-shell-main-body"))).width,
        0,
      );
      // Without an open sidebar, nothing offsets the content.
      expect(wide.x).toBeCloseTo(full.x, 0);
      expect(wide.width).toBeCloseTo(full.width, 0);
      for (const [name, outer] of [
        ["popout", popout],
        ["feature", feature],
        ["wide", wide],
      ] as const) {
        const nested = await getBox(
          page.locator(`[aria-label="Nested ${name} band"]`),
        );
        expect(nested.x).toBeCloseTo(outer.x, 0);
        expect(nested.width).toBeCloseTo(outer.width, 0);
      }
      const explicitContent = await getBox(
        page.locator('[aria-label="Content band"]'),
      );
      expect(explicitContent.x).toBeCloseTo(content.x, 0);
      expect(explicitContent.width).toBeCloseTo(content.width, 0);
      if (width === 1440) {
        expect(content.width).toBeCloseTo(640, 0);
        expect(popout.width).toBeCloseTo(672, 0);
        expect(feature.width).toBeCloseTo(784, 0);
      } else {
        expect(content.width).toBeGreaterThan(300);
      }
    });
  }

  for (const width of [1440, 560]) {
    test(`places the text of a Prose in the centered column and its bands in their own columns at ${width}px`, async ({
      page,
      q,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const content = await getBox(q.main().locator("#layout-content"));
      const prose = page.locator('[aria-label="Prose with bands"]');
      const text = await getBox(
        query(prose).text("Prose text", { exact: true }),
      );
      expect(text.x).toBeCloseTo(content.x, 0);
      expect(text.width).toBeCloseTo(content.width, 0);
      // A band in the Prose takes the same columns as a band in the body.
      for (const name of ["Popout", "Feature", "Wide", "Full"]) {
        const outer = await getBox(page.locator(`[aria-label="${name} band"]`));
        const inner = await getBox(
          page.locator(`[aria-label="Prose ${name.toLowerCase()} band"]`),
        );
        expect(inner.x).toBeCloseTo(outer.x, 0);
        expect(inner.width).toBeCloseTo(outer.width, 0);
      }
    });
  }

  test("keeps the wide band centered on the content beside an open start sidebar while the full band fills the main body", async ({
    page,
    q,
  }) => {
    await q.button("Toggle layout navigation").click();
    await expect(getSidebar(q, "Layout navigation")).toHaveCSS(
      "width",
      "192px",
    );
    const body = q.main().locator(":scope > .ui-shell-main-body");
    const content = q.main().locator("#layout-content");
    const wide = page.locator('[aria-label="Wide band"]');
    const full = page.locator('[aria-label="Full band"]');
    // The body starts after the sidebar, and the content stays centered in the
    // 1440px shell, so the wide band ends 192px before the shell edge.
    await expect.poll(async () => (await getBox(body)).x).toBeCloseTo(192, 0);
    // The wide band stays centered on the content on every frame of the fold,
    // so its width carries the wait for the fold to end.
    await expect
      .poll(async () => (await getBox(wide)).width)
      .toBeCloseTo(1056, 0);
    await expectCentered(wide, content);
    expect((await getBox(wide)).x).toBeCloseTo(192, 0);
    // A wide band inside a full band selects the same columns.
    const nestedWide = await getBox(
      page.locator('[aria-label="Nested wide band"]'),
    );
    expect(nestedWide.x).toBeCloseTo(192, 0);
    expect(nestedWide.width).toBeCloseTo(1056, 0);
    const fullBox = await getBox(full);
    expect(fullBox.x).toBeCloseTo(192, 0);
    expect(fullBox.width).toBeCloseTo(1248, 0);
    // At 1100px, the 908px body has 100px left for compensation after the
    // content, popout, feature, and gutter tracks. The wide band gives the rest
    // of the sidebar width back and stays centered on the content.
    await page.setViewportSize({ width: 1100, height: 900 });
    await expect
      .poll(async () => (await getBox(wide)).width)
      .toBeCloseTo(808, 0);
    await expectCentered(wide, content);
    expect((await getBox(wide)).x).toBeCloseTo(192, 0);
    expect((await getBox(full)).width).toBeCloseTo(908, 0);
  });

  // https://github.com/ariakit/ariakit/issues/7532
  test("collapses an open sidebar at 3xl with the fold and compensation together", async ({
    page,
    q,
    browserName,
  }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await q.button("Toggle layout navigation").click();
    const sidebar = getSidebar(q, "Layout navigation");
    const link = query(sidebar).link("Layout section");
    const toggle = q.button("Toggle layout navigation");
    await expect(sidebar).toHaveCSS("width", "192px");
    await link.focus();
    await expect(link).toBeFocused();
    // Start recording before the resize. Resolving a locator after it can take
    // longer than the fold on a busy runner.
    await using recording = await sidebar.evaluateHandle((column) => {
      const body = column.parentElement?.querySelector(
        ".ui-shell-main > .ui-shell-main-body",
      );
      if (!body) {
        throw new Error("Missing main body");
      }
      const samples: { width: number; space: number }[] = [];
      // A busy CI runner can render no frame during the whole fold, so the
      // samples may jump to zero. Transition events still arrive with the next
      // frame and show whether the width transition ran without being
      // cancelled. The sync check below only compares the frames it samples.
      const transitions: string[] = [];
      const onTransition = (event: Event) => {
        if (event.target !== column) return;
        if (!(event instanceof TransitionEvent)) return;
        if (event.propertyName !== "width") return;
        transitions.push(event.type);
      };
      column.addEventListener("transitionrun", onTransition);
      column.addEventListener("transitioncancel", onTransition);
      const finished = new Promise<{
        samples: typeof samples;
        transitions: typeof transitions;
      }>((resolve) => {
        const sample = () => {
          const width = column.getBoundingClientRect().width;
          samples.push({
            width,
            space: Number.parseFloat(
              getComputedStyle(body).getPropertyValue("--shell-start-1-space"),
            ),
          });
          if (width === 0) {
            // A cancel that this frame's style change causes dispatches its
            // event in the next frame, before its animation frame callbacks.
            requestAnimationFrame(() => {
              column.removeEventListener("transitionrun", onTransition);
              column.removeEventListener("transitioncancel", onTransition);
              resolve({ samples, transitions });
            });
          } else {
            requestAnimationFrame(sample);
          }
        };
        sample();
      });
      return { finished };
    });
    await page.setViewportSize({ width: 740, height: 900 });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const { samples, transitions } = await recording.evaluate(
      ({ finished }) => finished,
    );
    // WebKit can cancel the exit fold on a breakpoint resize, as the display
    // tests describe.
    // https://github.com/ariakit/ariakit/issues/7972
    if (browserName !== "webkit") {
      expect(transitions).toContain("transitionrun");
      expect(transitions).not.toContain("transitioncancel");
    }
    for (const sample of samples) {
      expect(Math.abs(sample.width - sample.space)).toBeLessThan(2);
    }
    await expect(sidebar).toHaveCSS("width", "0px");
    await expect(link).toBeHidden();
    await expect(q.navigation("Layout navigation")).toHaveCount(0);
    await q.combobox("Scenario").focus();
    await page.keyboard.press("Tab");
    if (await q.checkbox("Right to left").isVisible()) {
      await expect(q.checkbox("Right to left")).toBeFocused();
      await page.keyboard.press("Tab");
    }
    await expect(toggle).toBeFocused();
    await page.setViewportSize({ width: 800, height: 900 });
    await expect(link).toBeVisible();
    await expect(sidebar).toHaveCSS("width", "192px");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  // https://github.com/ariakit/ariakit/issues/7532
  test("aligns intro and main content with a sidebar that starts below the intro", async ({
    page,
    q,
  }) => {
    await q.button("Toggle layout navigation").click();
    await expect(getSidebar(q, "Layout navigation")).toHaveCSS(
      "width",
      "192px",
    );
    const toggle = q.button("Toggle layout contents");
    const end = getSidebar(q, "Layout contents");
    const heading = q.heading("Columns and frames");
    const content = q.main().locator("#layout-content");
    for (const unbounded of [false, true]) {
      await q.checkbox("Unbounded content").setChecked(unbounded);
      for (const open of [false, true, false]) {
        if ((await toggle.getAttribute("aria-expanded")) !== String(open)) {
          await toggle.click();
        }
        await expect(end).toHaveCSS("width", open ? "160px" : "0px");
        await expect
          .poll(
            async () => (await getBox(heading)).x - (await getBox(content)).x,
          )
          .toBeCloseTo(0, 0);
        await expect
          .poll(
            async () =>
              (await getBox(heading)).width - (await getBox(content)).width,
          )
          .toBeCloseTo(0, 0);
        const intro = await getBox(
          page.locator('[aria-label="Page introduction"]'),
        );
        expect(intro.x + intro.width).toBeCloseTo(1440, 0);
      }
    }
  });
});
