import { expect, test, beforeEach, describe } from "vitest";
import { page, userEvent } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  expectCentered,
  getContent,
  getShell,
  getSidebar,
  sampleCenterOffset,
  selectScenario,
} from "./browser.test-helper.ts";

// The default header adds its facing border to the 64px of its control and the
// space above and below it.
const CONTROL_HEIGHT = 40;
const PART_PADDING = 12;
const HEADER_BORDER = 1;
const HEADER_HEIGHT = CONTROL_HEIGHT + PART_PADDING * 2 + HEADER_BORDER;
const CONTENT_WIDTH = 672;
// The shell's motion duration.
const DURATION = 300;

// https://github.com/ariakit/ariakit/pull/7536#discussion_r4023543418
test("keeps the sticky sidebar below a header with a caller shell style", async () => {
  await page.viewport(1600, 900);
  window.scrollTo(0, 300);
  await expect
    .poll(() => {
      const [header, sidebar] = [
        getBox(page.getByRole("banner")),
        getBox(page.getByRole("navigation", { name: "Documentation" })),
      ];
      return sidebar.y - header.y - header.height;
    })
    .toBeCloseTo(0, 0);
});

test("centers a default header button inside the border", async () => {
  await page.viewport(1600, 900);
  const header = getBox(page.getByRole("banner"));
  const button = getBox(page.getByRole("button", { name: "Toggle sidebar" }));
  expect(button.height).toBeCloseTo(CONTROL_HEIGHT, 0);
  expect(header.height).toBeCloseTo(HEADER_HEIGHT, 0);
  expect(button.x - header.x).toBeCloseTo(PART_PADDING, 0);
  expect(button.y - header.y).toBeCloseTo(PART_PADDING, 0);
  expect(
    header.y + header.height - button.y - button.height - HEADER_BORDER,
  ).toBeCloseTo(PART_PADDING, 0);
});

test("shrinks breakouts before content and keeps only the main gutter on mobile", async () => {
  await page.viewport(1600, 900);
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  await expect.element(getSidebar("Documentation")).toHaveStyle("width: 0px");
  for (const width of [1200, 960, 820, 768, 560, 360]) {
    await page.viewport(width, 900);
    await expect
      .poll(() => getBox(getContent()).width)
      .toBeCloseTo(Math.min(CONTENT_WIDTH, width - PART_PADDING * 2), 0);
    if (width <= CONTENT_WIDTH) {
      expect(getBox(getContent()).x).toBeCloseTo(PART_PADDING, 0);
    }
  }
});

describe("responsive toggles", () => {
  beforeEach(() => page.viewport(1600, 900));

  // Chat and settings hide their toggles with the same rule as docs. Dashboard
  // also covers a nested shell width.
  for (const scenario of ["docs", "dashboard"]) {
    // https://github.com/ariakit/ariakit/pull/7533#discussion_r4020675160
    test(`${scenario} hides toggles below their sidebar collapse width`, async () => {
      await selectScenario(scenario);
      const toggles = page
        .getByRole("button", { includeHidden: true })
        .and(page.getByCss("[aria-controls][aria-expanded]"));
      await expect
        .element(toggles)
        .toHaveLength(scenario === "settings" ? 1 : 2);
      const permanentToggle = page.getByRole("button", {
        name: "Toggle sidebar",
      });
      for (const toggle of toggles.all()) {
        await expect.element(toggle).toBeVisible();
        if (toggle.element().getAttribute("aria-expanded") === "false") {
          await toggle.click();
        }
        await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
        const panelId = toggle.element().getAttribute("aria-controls");
        await expect.element(page.getByCss(`[id="${panelId}"]`)).toBeVisible();
      }

      // The nested dashboard shell must use its own width, even while the outer
      // shell stays above the default 768px collapse step.
      await page.viewport(scenario === "dashboard" ? 900 : 560, 900);
      for (const toggle of toggles.all()) {
        const panelId = toggle.element().getAttribute("aria-controls");
        const panel = page.getByCss(`[id="${panelId}"]`);
        if (
          scenario === "dashboard" &&
          toggle.element().getAttribute("aria-label") === "Toggle sidebar"
        ) {
          await expect.element(toggle).toBeVisible();
          await expect.element(panel).toBeVisible();
        } else {
          await expect.element(panel).not.toBeVisible();
          await expect.element(toggle).not.toBeVisible();
        }
      }
      if (scenario === "dashboard") {
        await permanentToggle.click();
        await expect
          .element(page.getByRole("navigation", { name: "Workspace" }))
          .not.toBeInTheDocument();
        await permanentToggle.click();
        await expect
          .element(page.getByRole("navigation", { name: "Workspace" }))
          .toBeVisible();
      }

      await page.viewport(1600, 900);
      for (const toggle of toggles.all()) {
        await expect.element(toggle).toBeVisible();
        await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
        const panelId = toggle.element().getAttribute("aria-controls");
        await expect.element(page.getByCss(`[id="${panelId}"]`)).toBeVisible();
      }
    });
  }
});

describe("wide", () => {
  // Full centering with the start sidebar needs 256 + 768 + 24 + 144 + 256
  // pixels, including the two pairs of breakout tracks.
  beforeEach(() => page.viewport(1600, 900));

  test("moves the compensation in step with the drawer motion", async () => {
    const shell = getShell();
    const content = getContent();
    await expectCentered(content, shell);
    await page.getByRole("button", { name: "Toggle sidebar" }).click();
    // The drawer folds over the shell's duration, and the compensation must
    // follow it on every frame rather than jump at either end.
    const largest = await sampleCenterOffset(content, shell, DURATION);
    expect(largest).toBeLessThan(2);
    await expect.element(getSidebar("Documentation")).toHaveStyle("width: 0px");
    await expectCentered(content, shell);
  });

  test("folds a closed sidebar to nothing and takes its links out of the tab order", async () => {
    const sidebar = getSidebar("Documentation");
    const toggle = page.getByRole("button", { name: "Toggle sidebar" });
    const link = sidebar.getByRole("link", { name: "Installation" });
    await expect.element(link).toBeVisible();
    await toggle.click();
    await expect.element(link).not.toBeInTheDocument();
    toggle.element().focus();
    await userEvent.tab();
    await expect
      .element(page.getByRole("link", { name: "Ariakit UI" }))
      .toHaveFocus();
    await toggle.click();
    await expect.element(link).toBeVisible();
  });
});

describe("desktop", () => {
  beforeEach(() => page.viewport(1280, 800));

  for (const rtl of [false, true]) {
    for (const inset of ["none", "body margin", "panel padding"]) {
      test(`covers the seams of the sidebars with the bars of their current sections${inset === "none" ? "" : ` unless a ${inset} keeps the bodies off them`}${rtl ? " in RTL" : ""}`, async () => {
        if (rtl) {
          await setChecked(
            page.getByRole("checkbox", { name: "Right to left" }),
            true,
          );
        }
        await page
          .getByRole("combobox", { name: "Sidebar inset" })
          .selectOptions(inset);
        await page
          .getByRole("button", { name: "Toggle table of contents" })
          .click();
        // The end bar of the documentation and the start bar of the table of
        // contents face the seams. The seam of a start sidebar is on the inline
        // end, where overflow can scroll.
        for (const [name, seamOnRight] of [
          ["Documentation", !rtl],
          ["On this page", rtl],
        ] as const) {
          // The panel draws the seam, and its body scrolls the covering nav.
          const panel = page.getByRole("navigation", { name });
          const body = panel.getByCss(".ui-shell-sidebar-body");
          const nav = body.getByCss(".ui-nav");
          const bar = nav.getByCss(".ui-bar:visible");
          await expect
            .poll(() =>
              getComputedStyle(panel.element()).getPropertyValue(
                `border-${seamOnRight ? "right" : "left"}-width`,
              ),
            )
            .toBe("1px");
          // The body scrolls, so it clips at its padding box, which reaches
          // over the seam too, and so does the bar. The nav stays inside the
          // seam. A body margin or panel padding keeps the body, the nav, and
          // the bar that far inside the seam.
          await expect
            .poll(() => {
              // The reach changes only the inline margin and padding of the
              // body, so the top sides show the inset.
              const [boxes, margin, padding] = [
                [bar, nav, body].map(getBox),
                Number.parseFloat(getComputedStyle(body.element()).marginTop),
                Number.parseFloat(getComputedStyle(panel.element()).paddingTop),
              ];
              const frame = getBox(panel);
              const end = frame.x + frame.width;
              const offsets = boxes.map((box) =>
                Math.round(
                  seamOnRight ? end - box.x - box.width : box.x - frame.x,
                ),
              );
              return offsets.map((offset) => offset - margin - padding);
            })
            .toEqual(inset === "none" ? [0, 1, 0] : [1, 1, 1]);
          if (inset === "body margin") {
            await expect.element(body).not.toHaveStyle("margin-top: 0px");
          }
          if (inset === "panel padding") {
            await expect.element(panel).not.toHaveStyle("padding-top: 0px");
          }
          // Reaching over the seam doesn't widen what the body scrolls.
          await expect
            .poll(() => body.element().scrollWidth - body.element().clientWidth)
            .toBe(0);
        }
      });
    }
  }

  // https://github.com/ariakit/ariakit/pull/9190#discussion_r5059669688
  test("keeps a covering navigation inside the seam when the body has another direction", async () => {
    await page
      .getByRole("button", { name: "Toggle table of contents" })
      .click();
    for (const [name, seamOnRight] of [
      ["Documentation", true],
      ["On this page", false],
    ] as const) {
      const panel = page.getByRole("navigation", { name });
      const body = panel.getByCss(".ui-shell-sidebar-body");
      const nav = body.getByCss(".ui-nav");
      for (const dir of ["ltr", "rtl"]) {
        body.element().setAttribute("dir", dir);
        // The seam is 1px wide, and only the side that faces main has one.
        await expect
          .poll(() => {
            const [frame, box] = [getBox(panel), getBox(nav)];
            const left = box.x - frame.x;
            const right = frame.x + frame.width - box.x - box.width;
            return [left, right].map(Math.round);
          })
          .toEqual(seamOnRight ? [0, 1] : [1, 0]);
      }
    }
  });

  test("lands a fragment link below the sticky header", async () => {
    await page
      .getByRole("button", { name: "Toggle table of contents" })
      .click();
    await page
      .getByRole("navigation", { name: "On this page" })
      .getByRole("link", { name: "Centering" })
      .click();
    await expect.poll(() => location.hash).toBe("#centering");
    const heading = page.getByRole("heading", { name: "Centering", level: 2 });
    const box = getBox(heading);
    // The anchor's own margin keeps it at least one rem below the header. The
    // page's scroll padding, the documented rule for focused controls, adds to
    // that margin rather than replacing it.
    expect(box.y).toBeGreaterThanOrEqual(HEADER_HEIGHT + 16 - 1);
  });

  test("keeps every focused link below the sticky header on a tab through the page", async () => {
    const links = page
      .getByRole("main")
      .getByRole("link", { name: /^Back to the top/ });
    await expect.element(links).toHaveLength(8);
    const header = page.getByRole("banner");
    page.getByRole("link", { name: "link back to the top" }).element().focus();
    for (let index = 0; index < 8; index += 1) {
      await userEvent.tab();
      const link = links.nth(index);
      await expect.element(link).toHaveFocus();
      const [linkBox, headerBox] = [getBox(link), getBox(header)];
      expect(linkBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height);
    }
  });
});
