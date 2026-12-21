import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { examples } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test(
  "moves keyboard focus between tabs without selecting",
  examples("Folder tabs"),
  async () => {
    const box = page.getByRole("article", { name: "Folder tabs" });
    await box.getByRole("tab", { name: "Code" }).click();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(box.getByRole("tab", { name: "Usage" })).toHaveFocus();
    await expect
      .element(box.getByRole("tab", { name: "Usage" }))
      .toHaveAttribute("aria-selected", "false");
    await expect
      .element(box.getByRole("tab", { name: "Code" }))
      .toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{Enter}");
    await expect
      .element(box.getByRole("tab", { name: "Usage" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(box.getByRole("tab", { name: "Code" }))
      .toHaveAttribute("aria-selected", "false");
  },
);

test(
  "keeps the names of custom strip scroll buttons",
  examples(
    "Overflowing strip with brand buttons",
    "Overflowing strip with arrow icons",
  ),
  async () => {
    for (const name of [
      "Overflowing strip with brand buttons",
      "Overflowing strip with arrow icons",
    ]) {
      const box = page.getByRole("article", { name });
      await expect
        .element(
          box.getByRole("button", {
            name: "Scroll forward",
            includeHidden: true,
          }),
        )
        .not.toBeInTheDocument();
      await expect
        .element(box.getByRole("button", { name: "Next tabs" }))
        .toBeVisible();
      await expect
        .element(
          box.getByRole("button", {
            name: "Previous tabs",
            includeHidden: true,
          }),
        )
        .toHaveAttribute("aria-disabled", "true");
    }
  },
);

test(
  "lets an overflowing strip scroll to the tabs that do not fit",
  examples("Overflowing strip"),
  async () => {
    const strip = page
      .getByRole("article", { name: "Overflowing strip" })
      .getByRole("tablist", { name: "Overflowing strip" });
    await strip.hover();
    await commands.wheel(400, 0);
    await expect.poll(() => strip.element().scrollLeft).toBeGreaterThan(0);
  },
);

test(
  "selects a folder tab without animating its curves or the panel corners",
  examples("Full-width strip with the last tab selected"),
  async () => {
    const box = page.getByRole("article", {
      name: "Full-width strip with the last tab selected",
    });
    await box.getByRole("tab", { name: "Preview" }).click();
    const usage = box.getByRole("tab", { name: "Usage" });
    // Records the curves and the panel corners on the frames after the tab is
    // selected. A transition, or a curve that overflows the strip for a moment,
    // shows as more than one value. The promise stays open while Playwright
    // clicks the tab.
    const tab = usage.element();
    const panel = tab
      .closest(".ui-tabs")
      ?.querySelector(":scope > :has(> [role=tablist]) + *");
    if (!panel) throw new Error("Missing tab panels");
    const sizes = new Set<string>();
    const recording = new Promise<string[]>((resolve) => {
      let selectedFrames = 0;
      let frames = 0;
      const record = () => {
        frames += 1;
        if (tab.getAttribute("aria-selected") === "true") {
          selectedFrames += 1;
          const curves = `${getComputedStyle(tab, "::before").width} ${getComputedStyle(tab, "::after").width}`;
          const { borderTopLeftRadius, borderTopRightRadius } =
            getComputedStyle(panel);
          sizes.add(`${curves} ${borderTopLeftRadius} ${borderTopRightRadius}`);
        }
        // 30 frames outlast a tab transition. The total cap ends the record if
        // the click never selects the tab.
        if (selectedFrames > 30 || frames > 600) {
          resolve([...sizes]);
          return;
        }
        requestAnimationFrame(record);
      };
      requestAnimationFrame(record);
    });
    await usage.click();
    await expect.element(usage).toHaveAttribute("aria-selected", "true");
    expect(await recording).toHaveLength(1);
  },
);

// The page visual capture cannot show this: the light ring moves by 1px on a
// near-white page, below the comparison threshold.
test(
  "keeps the strip and panels on the root edge in block flow",
  examples("Default", "Block flow"),
  async () => {
    // In dark mode, the root edge is a real border, which keeps the margins
    // inside the root.
    await commands.emulateMedia({ colorScheme: "light" });
    const getEdgeOffsets = (title: string) => {
      const tab = page
        .getByRole("article", { name: title })
        .getByRole("tab", { name: "Preview" })
        .element();
      const root = tab.closest(".ui-tabs");
      if (!root) {
        throw new Error("Missing tabs root");
      }
      const panels = root.querySelector(":scope > :has(> [role=tablist]) + *");
      if (!panels) {
        throw new Error("Missing tab panels");
      }
      const rootBox = root.getBoundingClientRect();
      const tabTop = tab.getBoundingClientRect().top - rootBox.top;
      const panelsBottom =
        rootBox.bottom - panels.getBoundingClientRect().bottom;
      return [tabTop, panelsBottom];
    };
    // In a flex container, the tab and panels cover the root ring.
    const flexOffsets = getEdgeOffsets("Default");
    expect(flexOffsets).toEqual([-1, -1]);
    expect(getEdgeOffsets("Block flow")).toEqual(flexOffsets);
  },
);

// The root sets its default display with zero specificity, so a display
// class on the root wins. If it did not, this card would change only in
// low-contrast fills and edges, which the page visual capture can miss.
test("keeps a display class on the root", examples("Flex root"), () => {
  const tab = page
    .getByRole("article", { name: "Flex root" })
    .getByRole("tab", { name: "Preview" })
    .element();
  const root = tab.closest(".ui-tabs");
  if (!root) {
    throw new Error("Missing tabs root");
  }
  const display = getComputedStyle(root).display;
  expect(display).toBe("flex");
});

// A transparent root takes no strip darkening, so the strip shows the layer
// around the root. The default darkening is half a step, a low-contrast change
// that the page visual capture can miss.
test(
  "keeps the layer around a transparent root",
  examples("Transparent on a brand layer"),
  () => {
    const tab = page
      .getByRole("article", { name: "Transparent on a brand layer" })
      .getByRole("tab", { name: "Preview" })
      .element();
    const root = tab.closest(".ui-tabs");
    if (!root?.parentElement) {
      throw new Error("Missing tabs root");
    }
    const getLayer = (element: Element) =>
      getComputedStyle(element).getPropertyValue("--ak-layer");
    const layers = {
      root: getLayer(root),
      parent: getLayer(root.parentElement),
    };
    expect(layers.root).toBe(layers.parent);
  },
);

// The strip takes the layer of the root, also when the strip fades and the root
// has no chroma cap. A paler strip would show only in the folder edge and the
// hover pill, below the comparison threshold of the page visual capture.
test(
  "keeps the chroma of a vivid root in a strip that fades",
  examples("Without outer edge on a vivid light layer"),
  () => {
    const title = "Without outer edge on a vivid light layer";
    const list = page
      .getByRole("article", { name: title })
      .getByRole("tablist", { name: title })
      .element();
    const root = list.closest(".ui-tabs");
    if (!root) {
      throw new Error("Missing tabs root");
    }
    const getLayer = (element: Element) =>
      getComputedStyle(element).getPropertyValue("--ak-layer");
    const layers = { strip: getLayer(list), root: getLayer(root) };
    expect(layers.strip).toBe(layers.root);
  },
);

// Regression fixtures.
for (const name of ["Project", "Team"]) {
  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3973781700
  test(
    `keeps the ${name.toLowerCase()} panel visible with an explicit store`,
    examples("Tab panel shared store"),
    async () => {
      const box = page.getByRole("article", { name: "Tab panel shared store" });
      await expect
        .element(box.getByRole("tabpanel", { name: `${name} activity` }))
        .toBeVisible();
      await box.getByRole("tab", { name: `${name} reviews` }).click();
      await expect
        .element(box.getByRole("tabpanel", { name: `${name} reviews` }))
        .toBeVisible();
      await expect
        .element(box.getByText(`${name} review updates`))
        .toBeVisible();
      await box.getByRole("tab", { name: `${name} activity` }).click();
      await expect
        .element(box.getByRole("tabpanel", { name: `${name} activity` }))
        .toBeVisible();
      await expect
        .element(box.getByText(`${name} activity updates`))
        .toBeVisible();
    },
  );
}

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3973781700
test(
  "preserves an explicit tabId on a single panel",
  examples("Tab panel shared store"),
  async () => {
    const box = page.getByRole("article", { name: "Tab panel shared store" });
    await expect
      .element(box.getByRole("tabpanel", { name: "Pinned activity" }))
      .toBeVisible();
    await box.getByRole("tab", { name: "Pinned reviews" }).click();
    await expect
      .element(box.getByRole("tab", { name: "Pinned reviews" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(box.getByRole("tabpanel", { name: "Pinned activity" }))
      .not.toBeInTheDocument();
    await box.getByRole("tab", { name: "Pinned activity" }).click();
    await expect
      .element(box.getByRole("tabpanel", { name: "Pinned activity" }))
      .toBeVisible();
  },
);

test(
  "a tabs record keys its tabs and passes tab props",
  examples("Tabs record"),
  async () => {
    const box = page.getByRole("article", { name: "Tabs record" });
    // defaultSelectedId names a record key, so the keys are the tab ids.
    await expect
      .element(box.getByRole("tab", { name: "Usage" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(box.getByRole("tab", { name: "Code" }))
      .toHaveAttribute("aria-disabled", "true");

    await box.getByRole("tab", { name: "Preview" }).click();
    await expect
      .element(box.getByRole("tab", { name: "Preview" }))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(box.getByRole("tab", { name: "Code" })).toHaveFocus();
    await expect
      .element(box.getByRole("tab", { name: "Code" }))
      .toHaveAttribute("aria-selected", "false");
    await expect
      .element(box.getByRole("tab", { name: "Preview" }))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}");
    await expect
      .element(box.getByRole("tab", { name: "Usage" }))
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
      async () => {
        await commands.emulateMedia({ colorScheme, contrast });
        for (const [name, selected] of rootEdgeTabs) {
          const tab = page
            .getByRole("article", { name })
            .getByRole("tab", { name: selected });
          await expect.element(tab).toHaveAttribute("aria-selected", "true");
          const element = tab.element();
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
          const edges = {
            rootColor: rootStyle.getPropertyValue("--ak-edge"),
            rootWidth:
              Number.parseFloat(rootStyle.borderTopWidth) +
              Number.parseFloat(rootStyle.getPropertyValue("--ak-frame-ring")),
            panelColor: panelStyle.borderLeftColor,
            panelWidth: Number.parseFloat(panelStyle.borderLeftWidth),
            tabColor: tabStyle.borderLeftColor,
            tabWidth: Number.parseFloat(tabStyle.borderLeftWidth),
          };
          // A border, with the width and color of the root edge, so increased
          // contrast strengthens it once, as it does the root edge.
          expect(edges.panelWidth).toBe(edges.rootWidth);
          expect(edges.tabWidth).toBe(edges.rootWidth);
          // A hidden edge serializes its channels differently, but stays
          // transparent.
          if (/\/ 0\)$/.test(edges.rootColor)) {
            expect(edges.panelColor).toMatch(/\/ 0\)$/);
            expect(edges.tabColor).toMatch(/\/ 0\)$/);
            continue;
          }
          expect(edges.panelColor).toBe(edges.rootColor);
          expect(edges.tabColor).toBe(edges.rootColor);
        }
      },
    );
  }
}

test(
  "paints the strip color under the panel and the selected folder",
  examples("Default", "Adaptive root edge with padding"),
  async () => {
    // Light surfaces draw the root edge as a ring, which the borders lie on.
    await commands.emulateMedia({ colorScheme: "light" });
    for (const [name, selected, panelSurface, tabSurface] of [
      ["Default", "Preview", "strip", "strip"],
      // A hidden root ring would leave the strip color as a line around the
      // panel, which lies outside the root, so the panel takes the page. The
      // folder takes its own surface.
      ["Adaptive root edge with padding", "Code", "page", "folder"],
    ] as const) {
      const tab = page
        .getByRole("article", { name })
        .getByRole("tab", { name: selected });
      await expect.element(tab).toHaveAttribute("aria-selected", "true");
      const element = tab.element();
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
      // A style property resolves the variable, and a canvas converts the color
      // to 8-bit sRGB, so colors from different spaces compare.
      const paint = (node: HTMLElement, value: string) => {
        node.style.outlineColor = value;
        context.fillStyle = getComputedStyle(node).outlineColor;
        node.style.outlineColor = "";
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      };
      const surfaces = {
        strip: paint(strip, "var(--ak-layer)"),
        page: paint(root, "var(--ak-layer-parent)"),
        folder: paint(element, "var(--ak-layer)"),
        tab: paint(element, "var(--ak-frame-backdrop)"),
        panel: paint(panels, "var(--ak-frame-backdrop)"),
      };
      expect(surfaces.strip).not.toEqual(surfaces.page);
      expect(surfaces.panel).toEqual(surfaces[panelSurface]);
      expect(surfaces.tab).toEqual(surfaces[tabSurface]);
    }
  },
);

test(
  "fits stretched tabs before a button in a row",
  examples("Tab row"),
  async () => {
    const box = page.getByRole("article", { name: "Tab row" });
    const list = box.getByRole("tablist", { name: "Tab row stretch" });
    const tab = list.getByRole("tab", { name: "Support" });
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    // The selected last tab keeps its curve in the strip, so the strip has
    // nothing to scroll, and no tab lies under the button.
    await expect
      .poll(() => list.element().scrollWidth - list.element().clientWidth)
      .toBe(0);
    const tabBox = getBox(tab);
    const buttonBox = getBox(
      box.getByRole("button", { name: "Tab row stretch settings" }),
    );
    expect(tabBox.x + tabBox.width).toBeLessThanOrEqual(buttonBox.x + 0.5);
  },
);

test(
  "keeps the separator before a tab row frame while the pointer is on the frame",
  examples("Tab row frame"),
  async () => {
    const box = page.getByRole("article", { name: "Tab row frame" });
    // The frame is the parent of its name.
    const frame = box
      .getByText("Notes", { exact: true })
      .element().parentElement;
    if (!frame) throw new Error("Missing row frame");
    // The separator is hidden from screen readers, so it has no role or name.
    const separator = frame.previousElementSibling;
    if (!(separator instanceof HTMLElement)) {
      throw new Error("Missing separator");
    }
    await expect.element(separator).toHaveStyle("opacity: 1");
    // The sidebar button has a hover surface, so the separator gives way to it.
    await box.getByRole("button", { name: "Notes sidebar" }).hover();
    await expect.element(separator).toHaveStyle("opacity: 0");
    // The frame is static, so the separator shows beside it again. Each step
    // waits for a change, so the fade of the separator can't hide a failure.
    await userEvent.hover(frame);
    await expect.element(separator).toHaveStyle("opacity: 1");
  },
);

test(
  "moves between the tabs of a right-to-left row in visual order",
  examples("Tab row"),
  async () => {
    const list = page
      .getByRole("article", { name: "Tab row" })
      .getByRole("tablist", { name: "Tab row right to left" });
    await list.getByRole("tab", { name: "Quotes" }).click();
    await userEvent.keyboard("{ArrowLeft}");
    await expect
      .element(list.getByRole("tab", { name: "Billing" }))
      .toHaveFocus();
  },
);

test(
  "keeps a closable tab with aria-disabled",
  examples("Tab row"),
  async () => {
    const list = page
      .getByRole("article", { name: "Tab row" })
      .getByRole("tablist", { name: "Tab row closable" });
    await list.getByRole("tab", { name: "Billing" }).click();
    await userEvent.keyboard("{ArrowRight}");
    const support = list.getByRole("tab", { name: "Support" });
    await expect.element(support).toHaveFocus();
    await userEvent.keyboard("{Delete}");
    // A tab that closes would move the focus to the tab before it at once and
    // leave after its transition, so the tab must keep the focus and stay.
    await expect.element(support).toHaveFocus();
    await expect.element(list.getByRole("tab")).toHaveLength(3);
  },
);

// The row shows scroll buttons always, so the buttons of a hidden list would be
// focusable stops between the row buttons.
test(
  "skips a hidden tab list in a row with the Tab key",
  examples("Tab row"),
  async () => {
    const box = page.getByRole("article", { name: "Tab row" });
    box
      .getByRole("button", { name: "Tab row hidden list sidebar" })
      .element()
      .focus();
    await userEvent.tab();
    await expect
      .element(box.getByRole("button", { name: "Tab row hidden list new tab" }))
      .toHaveFocus();
  },
);

// The popover renders in a portal, but it is a child of the tab in the React
// tree, so its key presses reach the tab.
test(
  "edits a rename field in a closable tab with Backspace",
  examples("Tab row"),
  async () => {
    const list = page
      .getByRole("article", { name: "Tab row" })
      .getByRole("tablist", { name: "Tab row rename" });
    await list.getByRole("tab", { name: "Billing" }).dblClick();
    const field = page
      .getByRole("dialog", { name: "Rename Billing" })
      .getByRole("textbox", { name: "Name" });
    await expect.element(field).toHaveFocus();
    // The portal keeps the field out of the tab and its scroll container, so a
    // person can see it and click it.
    expect(list.element()).not.toContainElement(field.element());
    await field.click();
    await userEvent.keyboard("{End}");
    await userEvent.keyboard("{Backspace}");
    await userEvent.keyboard("{Delete}");
    await expect.element(field).toHaveValue("Billin");
    await userEvent.keyboard("{Enter}");
    await expect
      .element(list.getByRole("tab", { name: "Billin" }))
      .toHaveFocus();
    await expect.element(list.getByRole("tab")).toHaveLength(3);
  },
);

// A pressed toggle matches the selected state, which would give a button in a
// tab row the look of a second selected tab.
test(
  "keeps a pressed tab row button like a tab that is not selected",
  examples("Tab row with a glider"),
  async () => {
    const box = page.getByRole("article", { name: "Tab row with a glider" });
    const button = box.getByRole("button", {
      name: "Tab row glider fold hide name",
    });
    const getLook = () => {
      const element = button.element();
      const { backgroundColor, color } = getComputedStyle(element);
      const { backgroundImage } = getComputedStyle(element, "::before");
      return [backgroundColor, color, backgroundImage].join(" | ");
    };
    button.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    await expect.element(button).toHaveAttribute("aria-pressed", "false");
    const unpressed = getLook();
    await button.click();
    // The pointer would keep the hover state on the button.
    await userEvent.pointer({ coords: { x: 0, y: 0 } });
    await expect.element(button).toHaveAttribute("aria-pressed", "true");
    await expect.poll(getLook).toBe(unpressed);
  },
);

// https://github.com/ariakit/ariakit/pull/7536#discussion_r4022810357
test("changes bar placement keyboard navigation to right-to-left order", async () => {
  await page.getByRole("checkbox", { name: "Tabs right to left" }).click();
  const tabs = page.getByRole("tablist", { name: "Bar placement" });
  await tabs.getByRole("tab", { name: "Preview" }).click();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(tabs.getByRole("tab", { name: "Code" })).toHaveFocus();
  await expect
    .element(tabs.getByRole("tab", { name: "Code" }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(tabs.getByRole("tab", { name: "Project settings" }))
    .toHaveFocus();
  await expect
    .element(tabs.getByRole("tab", { name: "Project settings" }))
    .toHaveAttribute("aria-selected", "true");
});

// https://github.com/ariakit/ariakit/issues/7482
test("moves and selects tabs in right-to-left order", async () => {
  const box = page.getByRole("article", { name: "Right to left" });
  const drafts = box.getByRole("tab", { name: "المسودات" });
  const review = box.getByRole("tab", { name: "قيد المراجعة" });
  const published = box.getByRole("tab", { name: "المنشورة" });

  await drafts.click();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(review).toHaveFocus();
  await expect.element(review).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(drafts).toHaveFocus();
  await expect.element(drafts).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(published).toHaveFocus();
  await expect.element(published).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(drafts).toHaveFocus();
  await expect.element(drafts).toHaveAttribute("aria-selected", "true");
});

for (const [name, label] of [
  ["Default", "Preview"],
  ["Overflowing strip", "Overview"],
  ["Tabs record", "Usage"],
  ["Tabs record", "Code"],
  ["folder tab with a long label", "Project settings and permissions"],
  ["flat tab with a long label", "Project settings and permissions"],
  ["bevel tab with a long label", "Project settings and permissions"],
] as const) {
  // https://github.com/ariakit/ariakit/issues/7482
  test(`renders a phrasing label in ${name}: ${label}`, () => {
    const tab = page
      .getByRole("article", { name })
      .getByRole("tab", { name: label });
    expect(tab.element().tagName).toBe("BUTTON");
    expect(tab.getByText(label, { exact: true }).element().tagName).toBe(
      "SPAN",
    );
  });
}

// https://github.com/ariakit/ariakit/issues/7961
test("omits false and true tabs array entries from keyboard navigation", async () => {
  const box = page.getByRole("article", { name: "Conditional tabs" });
  const tabs = box.getByRole("tablist", { name: "Project pages" });
  const checkbox = box.getByRole("checkbox", {
    name: "Can edit project settings",
  });
  const getNames = () =>
    tabs
      .getByRole("tab")
      .elements()
      .map((tab) => tab.textContent);
  // Without edit access, the Settings entry is false.
  expect(getNames()).toEqual(["Overview", "Request access", "Activity"]);
  const activity = tabs.getByRole("tab", { name: "Activity" });
  const activityElement = activity.element();
  await tabs.getByRole("tab", { name: "Overview" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(tabs.getByRole("tab", { name: "Request access" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(activity).toHaveFocus();
  await expect.element(activity).toHaveAttribute("aria-selected", "true");
  await expect
    .element(box.getByRole("tabpanel", { name: "Activity" }))
    .toMatchTextContent("Project activity");

  // With edit access, the Request access entry is true.
  await checkbox.click();
  expect(getNames()).toEqual(["Overview", "Settings", "Activity"]);
  // The surviving tab keeps its element when the entries around it change.
  expect(activity.element()).toBe(activityElement);
  await tabs.getByRole("tab", { name: "Overview" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(tabs.getByRole("tab", { name: "Settings" }))
    .toHaveFocus();
  await expect
    .element(box.getByRole("tabpanel", { name: "Settings" }))
    .toMatchTextContent("Project settings");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(activity).toHaveFocus();

  await checkbox.click();
  expect(getNames()).toEqual(["Overview", "Request access", "Activity"]);
  expect(activity.element()).toBe(activityElement);
});

// https://github.com/ariakit/ariakit/issues/7961
test("omits null and undefined tabs record entries from keyboard navigation", async () => {
  const box = page.getByRole("article", { name: "Conditional tabs" });
  const tabs = box.getByRole("tablist", { name: "Project pages record" });
  const getNames = () =>
    tabs
      .getByRole("tab")
      .elements()
      .map((tab) => tab.textContent);
  // Without edit access, the Settings entry is undefined.
  expect(getNames()).toEqual(["Overview", "Request access", "Activity"]);
  await tabs.getByRole("tab", { name: "Overview" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(tabs.getByRole("tab", { name: "Request access" }))
    .toHaveFocus();
  await expect
    .element(tabs.getByRole("tab", { name: "Request access" }))
    .toHaveAttribute("id", "conditional-record-request");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(tabs.getByRole("tab", { name: "Activity" }))
    .toHaveFocus();

  // With edit access, the Request access entry is null.
  await box
    .getByRole("checkbox", { name: "Can edit project settings" })
    .click();
  expect(getNames()).toEqual(["Overview", "Settings", "Activity"]);
  await expect
    .element(tabs.getByRole("tab", { name: "Settings" }))
    .toHaveAttribute("id", "conditional-record-settings");
  await tabs.getByRole("tab", { name: "Overview" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(tabs.getByRole("tab", { name: "Settings" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(tabs.getByRole("tab", { name: "Activity" }))
    .toHaveFocus();
});

test("names the scroll buttons of a tab list in a row", async () => {
  const box = page.getByRole("article", { name: "Tab row" });
  const lists = box.getByRole("tablist").elements();
  expect(lists.length).toBeGreaterThan(0);
  // The row holds the buttons of each tab list, outside the list, with the
  // names that a tab list gives them.
  await expect
    .element(
      box.getByRole("button", { name: "Previous tabs", includeHidden: true }),
    )
    .toHaveLength(lists.length);
  await expect
    .element(
      box.getByRole("button", { name: "Next tabs", includeHidden: true }),
    )
    .toHaveLength(lists.length);
  await expect
    .element(
      box.getByRole("button", { name: "Scroll forward", includeHidden: true }),
    )
    .not.toBeInTheDocument();
  for (const list of lists) {
    await expect
      .element(
        page.elementLocator(list).getByRole("button", { includeHidden: true }),
      )
      .toHaveLength(0);
  }
});

test("leaves out the scroll buttons of a hidden tab list in a row", async () => {
  // The row button is a child of the row, beside the tab list.
  const row = page
    .getByRole("button", { name: "Tab row hidden list sidebar" })
    .element().parentElement;
  if (!row) throw new Error("The row is missing.");
  await expect
    .element(
      page
        .elementLocator(row)
        .getByRole("button", { name: "Previous tabs", includeHidden: true }),
    )
    .toHaveLength(0);
  await expect
    .element(
      page
        .elementLocator(row)
        .getByRole("button", { name: "Next tabs", includeHidden: true }),
    )
    .toHaveLength(0);
});
