import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { getSidebar, selectScenario } from "./test-helpers.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ viewport: { width: 800, height: 900 } });

  // A display class that a caller passes to the sidebar reaches the panel. It
  // wins while the panel is open, but a closed panel must still leave the page
  // and the accessibility tree.
  test("removes a closed sidebar panel whose class sets its display", async ({
    q,
  }) => {
    await selectScenario(q, "geometry");
    const body = q.navigation("Layout navigation", { includeHidden: true });
    const toggle = q.button("Toggle layout navigation");
    await toggle.click();
    await expect(body).toBeVisible();
    // The scenario has no option for a display class on the panel, so the test
    // adds one, as the className of a caller would.
    await body.evaluate((element) => element.classList.add("grid"));
    await expect(body).toHaveCSS("display", "grid");
    await toggle.click();
    await expect(body).toHaveCSS("display", "none");
    await expect(q.navigation("Layout navigation")).toHaveCount(0);
  });

  for (const control of ["button", "breakpoint"]) {
    // https://github.com/ariakit/ariakit/pull/7533#discussion_r4020205511
    test(`removes the closed sidebar layout box and reopens through ${control} folds`, async ({
      page,
      q,
      browserName,
    }) => {
      await selectScenario(q, "geometry");
      const body = q.navigation("Layout navigation", { includeHidden: true });
      const column = getSidebar(q, "Layout navigation");
      const toggle = q.button("Toggle layout navigation");
      await expect(body).toHaveCSS("display", "none");
      expect(await body.boundingBox()).toBeNull();
      await toggle.click();
      await expect(column).toHaveCSS("width", "192px");

      for (const open of [false, true]) {
        // Sample before the interaction so runner latency cannot skip the fold.
        await using recording = await body.evaluateHandle((node, open) => {
          const column = node.parentElement;
          if (!column) {
            throw new Error("Missing sidebar column");
          }
          const samples: { width: number; display: string }[] = [];
          // A busy CI runner can render no frame during the whole fold, so the
          // samples may jump to the final width. Transition events still arrive
          // with the next frame and show whether the width transition ran
          // without being cancelled.
          const transitions: string[] = [];
          const onTransition = (event: TransitionEvent) => {
            if (event.target !== column) return;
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
              samples.push({ width, display: getComputedStyle(node).display });
              if (width === (open ? 192 : 0)) {
                // A cancel that this frame's style change causes dispatches its
                // event in the next frame, before its animation frame
                // callbacks.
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
        }, open);
        if (control === "button") {
          await toggle.click();
        } else {
          await page.setViewportSize({ width: open ? 800 : 740, height: 900 });
        }
        const { samples, transitions } = await recording.evaluate(
          ({ finished }) => finished,
        );
        const folding = samples.filter(({ width }) => width > 0 && width < 192);
        // WebKit cancels the exit transition when a query container around the
        // panel changes size, as the shell does on a breakpoint resize, and can
        // then close the column without a folding frame. The button folds only
        // the column, which is not a query container. Reopening must fold in
        // every browser, and the panel stays displayed while its column folds.
        // https://github.com/ariakit/ariakit/issues/7972
        const mayCancelExit =
          browserName === "webkit" && control === "breakpoint";
        if (open || !mayCancelExit) {
          const phase = open ? "reopening" : "closing";
          expect(transitions, `${phase} folds`).toContain("transitionrun");
          expect(transitions, `${phase} folds`).not.toContain(
            "transitioncancel",
          );
          for (const sample of folding) {
            expect(sample.display).not.toBe("none");
          }
        }
        if (open) {
          await expect(body).toBeVisible();
        } else {
          await expect(body).toHaveCSS("display", "none");
          expect(await body.boundingBox()).toBeNull();
          await expect(q.navigation("Layout navigation")).toHaveCount(0);
        }
      }
    });
  }
});
