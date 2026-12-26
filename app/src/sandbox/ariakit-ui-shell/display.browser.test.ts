import { expect, test, beforeEach } from "vitest";
import { page, server } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import {
  getSidebar,
  openSidebar,
  selectScenario,
} from "./browser.test-helper.ts";

beforeEach(() => page.viewport(800, 900));

// A display class that a caller passes to the sidebar reaches the panel. It
// wins while the panel is open, but a closed panel must still leave the page
// and the accessibility tree.
test("removes a closed sidebar panel whose class sets its display", async () => {
  await selectScenario("geometry");
  const body = page.getByRole("navigation", {
    name: "Layout navigation",
    includeHidden: true,
  });
  const toggle = page.getByRole("button", { name: "Toggle layout navigation" });
  await toggle.click();
  await expect.element(body).toBeVisible();
  // The scenario has no option for a display class on the panel, so the test
  // adds one, as the className of a caller would.
  body.element().classList.add("grid");
  await expect.element(body).toHaveStyle("display: grid");
  await toggle.click();
  await expect.element(body).toHaveStyle("display: none");
  await expect
    .element(page.getByRole("navigation", { name: "Layout navigation" }))
    .toHaveLength(0);
});

// A close during an open reverses the fold, which then ends before a whole
// fold. The panel must leave the tab order when that fold ends.
// https://github.com/ariakit/ariakit/pull/8800#discussion_r4901941250
test("hides the sidebar panel when a close during an open ends its fold", async () => {
  await selectScenario("geometry");
  const body = page.getByRole("navigation", {
    name: "Layout navigation",
    includeHidden: true,
  });
  await expect.element(body).toHaveStyle("display: none");
  const toggle = page
    .getByRole("button", { name: "Toggle layout navigation" })
    .element();
  const node = body.element();
  const column = node.parentElement;
  if (!column) {
    throw new Error("Missing sidebar column");
  }
  if (!(toggle instanceof HTMLElement)) {
    throw new Error("Missing sidebar toggle");
  }
  const link = node.querySelector("a");
  if (!link) {
    throw new Error("Missing sidebar link");
  }
  // Reading the animations updates the style, which starts the transitions of
  // the toggle.
  const setOpen = async (open: boolean) => {
    toggle.click();
    while (node.hasAttribute("data-open") !== open) {
      await new Promise((resolve) => setTimeout(resolve));
    }
    return column
      .getAnimations()
      .find(
        (animation) =>
          animation instanceof CSSTransition &&
          animation.transitionProperty === "width",
      );
  };
  const opening = await setOpen(true);
  // The scenario folds in 600ms, so the close comes during the open. The test
  // doesn't wait for frames, because a busy runner can render none.
  await new Promise((resolve) => setTimeout(resolve, 100));
  const closing = await setOpen(false);
  if (!opening || !closing) {
    throw new Error("Missing width transition");
  }
  const timing = (animation: Animation) =>
    Number(animation.effect?.getComputedTiming().endTime);
  await closing.finished;
  // The visibility of the column starts an open 0.01ms before its width, so it
  // can end its fold a fraction of a millisecond later. The finished promise
  // resolves before the callbacks of its frame, so the test waits two frames to
  // reach the next one.
  await flushFrames();
  link.focus();
  expect(timing(closing)).toBeLessThan(timing(opening));
  expect(document.activeElement).not.toBe(link);
});

for (const control of ["button", "breakpoint"]) {
  // https://github.com/ariakit/ariakit/pull/7533#discussion_r4020205511
  test(`removes the closed sidebar layout box and reopens through ${control} folds`, async () => {
    await selectScenario("geometry");
    const body = page.getByRole("navigation", {
      name: "Layout navigation",
      includeHidden: true,
    });
    const column = getSidebar("Layout navigation");
    const toggle = page.getByRole("button", {
      name: "Toggle layout navigation",
    });
    await expect.element(body).toHaveStyle("display: none");
    expect(body.element().getClientRects()).toHaveLength(0);
    await openSidebar(column, toggle);
    await expect.element(column).toHaveStyle("width: 192px");

    for (const open of [false, true]) {
      // Sample before the interaction so runner latency cannot skip the fold.
      const node = body.element();
      const column = node.parentElement;
      if (!column) {
        throw new Error("Missing sidebar column");
      }
      const samples: { width: number; display: string }[] = [];
      // A busy CI runner can render no frame during the whole fold, so the
      // samples may jump to the final width. Transition events still arrive
      // with the next frame and show whether the width transition ran without
      // being cancelled.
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

      if (control === "button") {
        await toggle.click();
      } else {
        await page.viewport(open ? 800 : 740, 900);
      }
      const result = await finished;
      const folding = result.samples.filter(
        ({ width }) => width > 0 && width < 192,
      );
      // WebKit cancels the exit transition when a query container around the
      // panel changes size, as the shell does on a breakpoint resize, and can
      // then close the column without a folding frame. The button folds only
      // the column, which is not a query container. Reopening must fold in
      // every browser, and the panel stays displayed while its column folds.
      // https://github.com/ariakit/ariakit/issues/7972
      const mayCancelExit =
        server.browser === "webkit" && control === "breakpoint";
      if (open || !mayCancelExit) {
        const phase = open ? "reopening" : "closing";
        expect(result.transitions, `${phase} folds`).toContain("transitionrun");
        expect(result.transitions, `${phase} folds`).not.toContain(
          "transitioncancel",
        );
        for (const sample of folding) {
          expect(sample.display).not.toBe("none");
        }
      }
      if (open) {
        await expect.element(body).toBeVisible();
      } else {
        await expect.element(body).toHaveStyle("display: none");
        expect(body.element().getClientRects()).toHaveLength(0);
        await expect
          .element(page.getByRole("navigation", { name: "Layout navigation" }))
          .toHaveLength(0);
      }
    }
  });
}
