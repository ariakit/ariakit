import type { Page } from "@playwright/test";
import { PNG } from "pngjs";
import { examples, withFramework } from "#app/test-utils/preview.ts";

interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Reads the red channel of each pixel in a page region, row by row. The Chrome
// project renders one device pixel per CSS pixel, and the tabs are gray, so red
// follows lightness.
async function getRedRows(page: Page, clip: Clip) {
  const buffer = await page.screenshot({ clip });
  const { data } = PNG.sync.read(buffer);
  return Array.from({ length: clip.height }, (_, row) =>
    Array.from(
      { length: clip.width },
      (_, column) => data[(row * clip.width + column) * 4] ?? 0,
    ),
  );
}

withFramework(import.meta.dirname, async ({ query, test }) => {
  test(
    "moves keyboard focus between tabs without selecting",
    examples("Folder tabs"),
    async ({ page, q }) => {
      const box = query(q.article("Folder tabs"));
      await box.tab("Code").click();
      await page.keyboard.press("ArrowRight");
      await test.expect(box.tab("Usage")).toBeFocused();
      await test
        .expect(box.tab("Usage"))
        .toHaveAttribute("aria-selected", "false");
      await test
        .expect(box.tab("Code"))
        .toHaveAttribute("aria-selected", "true");

      await page.keyboard.press("Enter");
      await test
        .expect(box.tab("Usage"))
        .toHaveAttribute("aria-selected", "true");
      await test
        .expect(box.tab("Code"))
        .toHaveAttribute("aria-selected", "false");
    },
  );

  test(
    "keeps the names of custom strip scroll buttons",
    examples(
      "Overflowing strip with brand buttons",
      "Overflowing strip with arrow icons",
    ),
    async ({ q }) => {
      for (const name of [
        "Overflowing strip with brand buttons",
        "Overflowing strip with arrow icons",
      ]) {
        const box = query(q.article(name));
        await test.expect(box.button("Next tabs")).toBeVisible();
        await test
          .expect(box.button("Previous tabs", { includeHidden: true }))
          .toHaveAttribute("aria-disabled", "true");
      }
    },
  );

  test(
    "lets an overflowing strip scroll to the tabs that do not fit",
    examples("Overflowing strip"),
    async ({ page, q }) => {
      const strip = query(q.article("Overflowing strip")).tablist(
        "Overflowing strip",
      );
      await strip.hover();
      await page.mouse.wheel(400, 0);
      await test.expect
        .poll(() => strip.evaluate((node) => node.scrollLeft))
        .toBeGreaterThan(0);
    },
  );

  test(
    "selects a folder tab without animating its curves or the panel corners",
    examples("Full-width strip with the last tab selected"),
    async ({ q }) => {
      const box = query(
        q.article("Full-width strip with the last tab selected"),
      );
      await box.tab("Preview").click();
      const usage = box.tab("Usage");
      // Records the curves and the panel corners on the frames after the tab is
      // selected. A transition, or a curve that overflows the strip for a
      // moment, shows as more than one value. The promise stays open while
      // Playwright clicks the tab.
      const recording = usage.evaluate((tab) => {
        const panel = tab
          .closest(".ui-tabs")
          ?.querySelector(":scope > :has(> [role=tablist]) + *");
        if (!panel) throw new Error("Missing tab panels");
        const sizes = new Set<string>();
        return new Promise<string[]>((resolve) => {
          let selectedFrames = 0;
          let frames = 0;
          const record = () => {
            frames += 1;
            if (tab.getAttribute("aria-selected") === "true") {
              selectedFrames += 1;
              const curves = `${getComputedStyle(tab, "::before").width} ${getComputedStyle(tab, "::after").width}`;
              const { borderTopLeftRadius, borderTopRightRadius } =
                getComputedStyle(panel);
              sizes.add(
                `${curves} ${borderTopLeftRadius} ${borderTopRightRadius}`,
              );
            }
            // 30 frames outlast a tab transition. The total cap ends the record
            // if the click never selects the tab.
            if (selectedFrames > 30 || frames > 600) {
              resolve([...sizes]);
              return;
            }
            requestAnimationFrame(record);
          };
          requestAnimationFrame(record);
        });
      });
      await usage.click();
      await test.expect(usage).toHaveAttribute("aria-selected", "true");
      test.expect(await recording).toHaveLength(1);
    },
  );

  // The page visual capture cannot show this: the light ring moves by 1px on a
  // near-white page, below the comparison threshold.
  test(
    "keeps the strip and panels on the root edge in block flow",
    examples("Default", "Block flow"),
    async ({ page, q }) => {
      // In dark mode, the root edge is a real border, which keeps the margins
      // inside the root.
      await page.emulateMedia({ colorScheme: "light" });
      const getEdgeOffsets = (title: string) =>
        query(q.article(title))
          .tab("Preview")
          .evaluate((tab) => {
            const root = tab.closest(".ui-tabs");
            if (!root) {
              throw new Error("Missing tabs root");
            }
            const panels = root.querySelector(
              ":scope > :has(> [role=tablist]) + *",
            );
            if (!panels) {
              throw new Error("Missing tab panels");
            }
            const rootBox = root.getBoundingClientRect();
            const tabTop = tab.getBoundingClientRect().top - rootBox.top;
            const panelsBottom =
              rootBox.bottom - panels.getBoundingClientRect().bottom;
            return [tabTop, panelsBottom];
          });
      // In a flex container, the tab and panels cover the root ring.
      const flexOffsets = await getEdgeOffsets("Default");
      test.expect(flexOffsets).toEqual([-1, -1]);
      test.expect(await getEdgeOffsets("Block flow")).toEqual(flexOffsets);
    },
  );

  // The root sets its default display with zero specificity, so a display
  // class on the root wins. If it did not, this card would change only in
  // low-contrast fills and edges, which the page visual capture can miss.
  test(
    "keeps a display class on the root",
    examples("Flex root"),
    async ({ q }) => {
      const display = await query(q.article("Flex root"))
        .tab("Preview")
        .evaluate((tab) => {
          const root = tab.closest(".ui-tabs");
          if (!root) {
            throw new Error("Missing tabs root");
          }
          return getComputedStyle(root).display;
        });
      test.expect(display).toBe("flex");
    },
  );

  // A transparent root takes no strip darkening, so the strip shows the layer
  // around the root. The default darkening is half a step, a low-contrast
  // change that the page visual capture can miss.
  test(
    "keeps the layer around a transparent root",
    examples("Transparent on a brand layer"),
    async ({ q }) => {
      const layers = await query(q.article("Transparent on a brand layer"))
        .tab("Preview")
        .evaluate((tab) => {
          const root = tab.closest(".ui-tabs");
          if (!root?.parentElement) {
            throw new Error("Missing tabs root");
          }
          const getLayer = (element: Element) =>
            getComputedStyle(element).getPropertyValue("--ak-layer");
          return { root: getLayer(root), parent: getLayer(root.parentElement) };
        });
      test.expect(layers.root).toBe(layers.parent);
    },
  );

  // The strip takes the layer of the root, also when the strip fades and the
  // root has no chroma cap. A paler strip would show only in the folder edge
  // and the hover pill, below the comparison threshold of the page visual
  // capture.
  test(
    "keeps the chroma of a vivid root in a strip that fades",
    examples("Without outer edge on a vivid light layer"),
    async ({ q }) => {
      const title = "Without outer edge on a vivid light layer";
      const layers = await query(q.article(title))
        .tablist(title)
        .evaluate((list) => {
          const root = list.closest(".ui-tabs");
          if (!root) {
            throw new Error("Missing tabs root");
          }
          const getLayer = (element: Element) =>
            getComputedStyle(element).getPropertyValue("--ak-layer");
          return { strip: getLayer(list), root: getLayer(root) };
        });
      test.expect(layers.strip).toBe(layers.root);
    },
  );

  // Regression fixtures.
  for (const name of ["Project", "Team"]) {
    // https://github.com/ariakit/ariakit/pull/5240#discussion_r3973781700
    test(
      `keeps the ${name.toLowerCase()} panel visible with an explicit store`,
      examples("Tab panel shared store"),
      async ({ q }) => {
        const box = query(q.article("Tab panel shared store"));
        await test.expect(box.tabpanel(`${name} activity`)).toBeVisible();
        await box.tab(`${name} reviews`).click();
        await test.expect(box.tabpanel(`${name} reviews`)).toBeVisible();
        await test.expect(box.text(`${name} review updates`)).toBeVisible();
        await box.tab(`${name} activity`).click();
        await test.expect(box.tabpanel(`${name} activity`)).toBeVisible();
        await test.expect(box.text(`${name} activity updates`)).toBeVisible();
      },
    );
  }

  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3973781700
  test(
    "preserves an explicit tabId on a single panel",
    examples("Tab panel shared store"),
    async ({ q }) => {
      const box = query(q.article("Tab panel shared store"));
      await test.expect(box.tabpanel("Pinned activity")).toBeVisible();
      await box.tab("Pinned reviews").click();
      await test
        .expect(box.tab("Pinned reviews"))
        .toHaveAttribute("aria-selected", "true");
      await test.expect(box.tabpanel("Pinned activity")).not.toBeVisible();
      await box.tab("Pinned activity").click();
      await test.expect(box.tabpanel("Pinned activity")).toBeVisible();
    },
  );

  test(
    "a tabs record keys its tabs and passes tab props",
    examples("Tabs record"),
    async ({ page, q }) => {
      const box = query(q.article("Tabs record"));
      // defaultSelectedId names a record key, so the keys are the tab ids.
      await test
        .expect(box.tab("Usage"))
        .toHaveAttribute("aria-selected", "true");
      await test
        .expect(box.tab("Code"))
        .toHaveAttribute("aria-disabled", "true");

      await box.tab("Preview").click();
      await test
        .expect(box.tab("Preview"))
        .toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("ArrowRight");
      await test.expect(box.tab("Code")).toBeFocused();
      await test
        .expect(box.tab("Code"))
        .toHaveAttribute("aria-selected", "false");
      await test
        .expect(box.tab("Preview"))
        .toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("ArrowRight");
      await test
        .expect(box.tab("Usage"))
        .toHaveAttribute("aria-selected", "true");
    },
  );

  const rootEdgeTabs = [
    ["Folder tabs", "Code"],
    ["Default", "Preview"],
    ["With padding", "Preview"],
    ["Thick edge", "Code"],
    ["Bold edge", "Usage"],
    ["Darkened strip without outer edge", "Code"],
    ["Adaptive root edge with padding", "Code"],
  ] as const;
  const rootEdgeBoxes = rootEdgeTabs.map(([name]) => name);

  for (const colorScheme of ["light", "dark"] as const) {
    for (const contrast of ["no-preference", "more"] as const) {
      test(
        `gives the panel and the selected folder the root edge in ${colorScheme} mode with ${contrast} contrast`,
        examples(...rootEdgeBoxes),
        async ({ page, q }) => {
          await page.emulateMedia({ colorScheme, contrast });
          for (const [name, selected] of rootEdgeTabs) {
            const tab = query(q.article(name)).tab(selected);
            await test.expect(tab).toHaveAttribute("aria-selected", "true");
            const edges = await tab.evaluate((element) => {
              const root = element.closest(".ui-tabs");
              const panels = root?.querySelector(
                ":scope > :has(> [role=tablist]) + *",
              );
              if (!root) {
                throw new Error("Missing tabs root");
              }
              if (!panels) {
                throw new Error("Missing tab panels");
              }
              const rootStyle = getComputedStyle(root);
              const panelStyle = getComputedStyle(panels);
              const tabStyle = getComputedStyle(element);
              return {
                rootColor: rootStyle.getPropertyValue("--ak-edge"),
                rootWidth:
                  Number.parseFloat(rootStyle.borderTopWidth) +
                  Number.parseFloat(
                    rootStyle.getPropertyValue("--ak-frame-ring"),
                  ),
                panelColor: panelStyle.borderLeftColor,
                panelWidth: Number.parseFloat(panelStyle.borderLeftWidth),
                tabColor: tabStyle.borderLeftColor,
                tabWidth: Number.parseFloat(tabStyle.borderLeftWidth),
              };
            });
            // A border, with the width and color of the root edge, so increased
            // contrast strengthens it once, as it does the root edge.
            test.expect(edges.panelWidth).toBe(edges.rootWidth);
            test.expect(edges.tabWidth).toBe(edges.rootWidth);
            // A hidden edge serializes its channels differently, but stays
            // transparent.
            if (/\/ 0\)$/.test(edges.rootColor)) {
              test.expect(edges.panelColor).toMatch(/\/ 0\)$/);
              test.expect(edges.tabColor).toMatch(/\/ 0\)$/);
              continue;
            }
            test.expect(edges.panelColor).toBe(edges.rootColor);
            test.expect(edges.tabColor).toBe(edges.rootColor);
          }
        },
      );
    }
  }

  test(
    "paints the strip color under the panel and the selected folder",
    examples("Default", "Adaptive root edge with padding"),
    async ({ page, q }) => {
      // Light surfaces draw the root edge as a ring, which the borders lie on.
      await page.emulateMedia({ colorScheme: "light" });
      for (const [name, selected, panelSurface, tabSurface] of [
        ["Default", "Preview", "strip", "strip"],
        // A hidden root ring would leave the strip color as a line around the
        // panel, which lies outside the root, so the panel takes the page. The
        // folder takes its own surface.
        ["Adaptive root edge with padding", "Code", "page", "folder"],
      ] as const) {
        const tab = query(q.article(name)).tab(selected);
        await test.expect(tab).toHaveAttribute("aria-selected", "true");
        const surfaces = await tab.evaluate((element) => {
          const root = element.closest(".ui-tabs");
          // TabList wraps the strip with its scroll buttons.
          const strip = root?.querySelector(":scope > * > [role=tablist]");
          const panels = strip?.parentElement?.nextElementSibling;
          if (!(element instanceof HTMLElement)) {
            throw new Error("Missing tab");
          }
          if (!(root instanceof HTMLElement)) {
            throw new Error("Missing tabs root");
          }
          if (!(strip instanceof HTMLElement)) {
            throw new Error("Missing tab strip");
          }
          if (!(panels instanceof HTMLElement)) {
            throw new Error("Missing tab panels");
          }
          const canvas = document.createElement("canvas");
          canvas.width = 1;
          canvas.height = 1;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) {
            throw new Error("Missing 2D context");
          }
          // A style property resolves the variable, and a canvas converts the
          // color to 8-bit sRGB, so colors from different spaces compare.
          const paint = (node: HTMLElement, value: string) => {
            node.style.outlineColor = value;
            context.fillStyle = getComputedStyle(node).outlineColor;
            node.style.outlineColor = "";
            context.fillRect(0, 0, 1, 1);
            return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
          };
          return {
            strip: paint(strip, "var(--ak-layer)"),
            page: paint(root, "var(--ak-layer-parent)"),
            folder: paint(element, "var(--ak-layer)"),
            tab: paint(element, "var(--ak-frame-backdrop)"),
            panel: paint(panels, "var(--ak-frame-backdrop)"),
          };
        });
        test.expect(surfaces.strip).not.toEqual(surfaces.page);
        test.expect(surfaces.panel).toEqual(surfaces[panelSurface]);
        test.expect(surfaces.tab).toEqual(surfaces[tabSurface]);
      }
    },
  );

  test(
    "leaves no line above a selected folder on a hidden root edge",
    examples("Adaptive root edge"),
    async ({ page, q }) => {
      // Light surfaces draw the root edge as a ring. Without padding, the top
      // border of the selected folder lies on that ring, outside the root.
      await page.emulateMedia({ colorScheme: "light" });
      const tab = query(q.article("Adaptive root edge")).tab("Code");
      await test.expect(tab).toHaveAttribute("aria-selected", "true");
      await tab.scrollIntoViewIfNeeded();
      const box = await tab.boundingBox();
      if (!box) {
        throw new Error("Missing tab box");
      }
      // Read a column of pixels across the top edge, from the page above the
      // root to the folder fill.
      const rows = await getRedRows(page, {
        x: Math.floor(box.x + box.width / 2),
        y: Math.floor(box.y) - 3,
        width: 1,
        height: 7,
      });
      const reds = rows.flat();
      const pageRed = reds[0] ?? 0;
      const fillRed = reds[6] ?? 0;
      // Each pixel is the page, the folder fill, or a blend of the two. The
      // strip color is darker than both.
      for (const red of reds) {
        test.expect(red).toBeGreaterThanOrEqual(Math.min(pageRed, fillRed) - 1);
      }
    },
  );

  test(
    "keeps one edge color where a folder curve meets the straight edges on a hidden root edge",
    examples("Adaptive root edge with padding"),
    async ({ page, q }) => {
      // A root edge hidden by its weight shows with more contrast. The bottom
      // curve of the selected folder overlaps its side border and the panel's
      // top border.
      await page.emulateMedia({ colorScheme: "light", contrast: "more" });
      const tab = query(q.article("Adaptive root edge with padding")).tab(
        "Code",
      );
      await test.expect(tab).toHaveAttribute("aria-selected", "true");
      await tab.scrollIntoViewIfNeeded();
      const box = await tab.boundingBox();
      if (!box) {
        throw new Error("Missing tab box");
      }
      // Read rows across the start side, from the middle of the folder down
      // past the seam, and keep the edge, which is the darkest pixel of each
      // row.
      const top = Math.floor(box.y + box.height / 2);
      const rows = await getRedRows(page, {
        x: Math.floor(box.x) - 3,
        y: top,
        width: 7,
        height: Math.ceil(box.y + box.height) - top + 2,
      });
      const edges = rows.map((row) => Math.min(...row));
      const side = edges[0] ?? 0;
      // The edge shows with more contrast, so the rows below measure it.
      test.expect(side).toBeLessThan(Math.max(...(rows[0] ?? [])) - 20);
      // A translucent edge that paints twice is darker than the straight side.
      for (const edge of edges) {
        test.expect(edge).toBeGreaterThanOrEqual(side - 3);
      }
    },
  );

  test(
    "fits stretched tabs before a button in a row",
    examples("Tab row"),
    async ({ q }) => {
      const box = q.article("Tab row");
      const list = query(box).tablist("Tab row stretch");
      const tab = query(list).tab("Support");
      await test.expect(tab).toHaveAttribute("aria-selected", "true");
      // The selected last tab keeps its curve in the strip, so the strip has
      // nothing to scroll, and no tab lies under the button.
      await test.expect
        .poll(() =>
          list.evaluate((node) => node.scrollWidth - node.clientWidth),
        )
        .toBe(0);
      const tabBox = await tab.boundingBox();
      const buttonBox = await query(box)
        .button("Tab row stretch settings")
        .boundingBox();
      if (!tabBox || !buttonBox) throw new Error("A box is missing.");
      test
        .expect(tabBox.x + tabBox.width)
        .toBeLessThanOrEqual(buttonBox.x + 0.5);
    },
  );

  test(
    "keeps the separator before a tab row frame while the pointer is on the frame",
    examples("Tab row frame"),
    async ({ q }) => {
      const box = query(q.article("Tab row frame"));
      // The frame is the parent of its name.
      const frame = box.text("Notes", { exact: true }).locator("..");
      // The separator is hidden from screen readers, so it has no role or name.
      const separator = frame.locator("xpath=preceding-sibling::*[1]");
      await test.expect(separator).toHaveCSS("opacity", "1");
      // The sidebar button has a hover surface, so the separator gives way to
      // it.
      await box.button("Notes sidebar").hover();
      await test.expect(separator).toHaveCSS("opacity", "0");
      // The frame is static, so the separator shows beside it again. Each step
      // waits for a change, so the fade of the separator can't hide a failure.
      await frame.hover();
      await test.expect(separator).toHaveCSS("opacity", "1");
    },
  );

  test(
    "moves between the tabs of a right-to-left row in visual order",
    examples("Tab row"),
    async ({ page, q }) => {
      const list = query(q.article("Tab row")).tablist("Tab row right to left");
      await query(list).tab("Quotes").click();
      await page.keyboard.press("ArrowLeft");
      await test.expect(query(list).tab("Billing")).toBeFocused();
    },
  );

  test(
    "keeps a closable tab with aria-disabled",
    examples("Tab row"),
    async ({ page, q }) => {
      const list = query(q.article("Tab row")).tablist("Tab row closable");
      await query(list).tab("Billing").click();
      await page.keyboard.press("ArrowRight");
      const support = query(list).tab("Support");
      await test.expect(support).toBeFocused();
      await page.keyboard.press("Delete");
      // A tab that closes would move the focus to the tab before it at once and
      // leave after its transition, so the tab must keep the focus and stay.
      await test.expect(support).toBeFocused();
      await test.expect(query(list).tab()).toHaveCount(3);
    },
  );

  // The row shows scroll buttons always, so the buttons of a hidden list would
  // be focusable stops between the row buttons.
  test(
    "skips a hidden tab list in a row with the Tab key",
    examples("Tab row"),
    async ({ page, q }) => {
      const box = query(q.article("Tab row"));
      await box.button("Tab row hidden list sidebar").focus();
      await page.keyboard.press("Tab");
      await test
        .expect(box.button("Tab row hidden list new tab"))
        .toBeFocused();
    },
  );

  // The popover renders in a portal, but it is a child of the tab in the React
  // tree, so its key presses reach the tab.
  test(
    "edits a rename field in a closable tab with Backspace",
    examples("Tab row"),
    async ({ page, q }) => {
      const list = query(q.article("Tab row")).tablist("Tab row rename");
      await query(list).tab("Billing").dblclick();
      const field = query(q.dialog("Rename Billing")).textbox("Name");
      await test.expect(field).toBeFocused();
      // The portal keeps the field out of the tab and its scroll container, so
      // a person can see it and click it.
      await field.click();
      await page.keyboard.press("End");
      await page.keyboard.press("Backspace");
      await page.keyboard.press("Delete");
      await test.expect(field).toHaveValue("Billin");
      await page.keyboard.press("Enter");
      await test.expect(query(list).tab("Billin")).toBeFocused();
      await test.expect(query(list).tab()).toHaveCount(3);
    },
  );

  // A pressed toggle matches the selected state, which would give a button in a
  // tab row the look of a second selected tab.
  test(
    "keeps a pressed tab row button like a tab that is not selected",
    examples("Tab row with a glider"),
    async ({ page, q }) => {
      const box = query(q.article("Tab row with a glider"));
      const button = box.button("Tab row glider fold hide name");
      const getLook = () =>
        button.evaluate((element) => {
          const { backgroundColor, color } = getComputedStyle(element);
          const { backgroundImage } = getComputedStyle(element, "::before");
          return [backgroundColor, color, backgroundImage].join(" | ");
        });
      await button.scrollIntoViewIfNeeded();
      await test.expect(button).toHaveAttribute("aria-pressed", "false");
      const unpressed = await getLook();
      await button.click();
      // The pointer would keep the hover state on the button.
      await page.mouse.move(0, 0);
      await test.expect(button).toHaveAttribute("aria-pressed", "true");
      await test.expect.poll(getLook).toBe(unpressed);
    },
  );
});
