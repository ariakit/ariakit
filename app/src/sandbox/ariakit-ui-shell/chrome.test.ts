import { expect, test, beforeEach, describe } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { getSidebar, selectScenario } from "./browser.test-helper.ts";

test("renders the docs page as one banner, one main, one contentinfo and labelled navigations", async () => {
  await expect.element(page.getByRole("banner")).toBeInTheDocument();
  await expect
    .element(page.getByRole("main"))
    .toContainElement(page.getByRole("heading", { name: "Shell", level: 1 }));
  await expect.element(page.getByRole("contentinfo")).toBeInTheDocument();
  await expect
    .element(page.getByRole("navigation", { name: "Documentation" }))
    .toBeInTheDocument();
  await expect
    .element(
      page.getByRole("navigation", {
        name: "On this page",
        includeHidden: true,
      }),
    )
    .toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7532
test("keeps a consumer toggle in step with the sidebar open attribute and panel id", async () => {
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  const body = page.getByRole("navigation", {
    name: "Documentation",
    includeHidden: true,
  });
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(toggle)
    .toHaveAttribute("aria-controls", body.element().id);
  await expect.element(body).toHaveAttribute("data-open", "");
  await expect.element(body).not.toHaveAttribute("open");
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
  await expect.element(body).not.toHaveAttribute("data-open");
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await expect.element(body).toHaveAttribute("data-open", "");
});

// https://github.com/ariakit/ariakit/issues/7532
test("opens the table of contents from its own toggle without touching the navigation", async () => {
  const contents = page.getByRole("navigation", {
    name: "On this page",
    includeHidden: true,
  });
  await expect.element(contents).not.toHaveAttribute("data-open");
  await page.getByRole("button", { name: "Toggle table of contents" }).click();
  await expect.element(contents).toHaveAttribute("data-open", "");
  await expect
    .element(page.getByRole("navigation", { name: "Documentation" }))
    .toHaveAttribute("data-open", "");
});

// https://github.com/ariakit/ariakit/issues/7532
test("keeps an uncontrolled panel open, with no toggle", async () => {
  await selectScenario("static");
  await expect
    .element(page.getByRole("complementary", { name: "Sections" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("complementary", { name: "Sections" }))
    .toHaveAttribute("data-open", "");
  await expect
    .element(page.getByRole("button", { name: "Toggle sidebar" }))
    .not.toBeInTheDocument();
});

test("keeps a navigation sidebar as the only landmark around its Nav rows", async () => {
  const navigation = page.getByRole("navigation", { name: "Documentation" });
  await expect
    .element(navigation.getByRole("link", { name: "Introduction" }))
    .toBeInTheDocument();
  await expect.element(navigation.getByRole("navigation")).toHaveLength(0);
});

test("keeps Nav rows a navigation inside a complementary sidebar", async () => {
  await selectScenario("static");
  const sidebar = page.getByRole("complementary", { name: "Sections" });
  const rows = sidebar.getByRole("navigation");
  await expect
    .element(rows.getByRole("link", { name: "Profile" }))
    .toBeInTheDocument();
});

test("keeps one main landmark across nested shells", async () => {
  await selectScenario("nested");
  await expect.element(page.getByRole("main")).toHaveLength(1);
  const main = page.getByRole("main");
  await expect
    .element(main.getByText("Middle introduction"))
    .toBeInTheDocument();
  await expect
    .element(main.getByRole("navigation", { name: "Inner navigation" }))
    .toBeInTheDocument();
});

// The navigation measures the footer without the border of its carousel root
// and reaches over that border, so the bar covers it without making the
// navigation scroll.
test("covers the border of a bordered footer navigation with its bar", async () => {
  await selectScenario("bar");
  await setChecked(
    page.getByRole("checkbox", { name: "Border on the footer navigation" }),
    true,
  );
  const nav = page.getByRole("navigation", { name: "Footer pages" });
  // The carousel root around the scrolling navigation draws the border.
  const parent = nav.element().parentElement;
  if (!parent) {
    throw new Error("Missing navigation container");
  }
  const root = page.elementLocator(parent);
  const bar = nav.getByRole("link", { name: "Home" }).getByCss(".ui-bar");
  await expect.element(root).toHaveStyle("border-bottom-width: 1px");
  await expect
    .poll(() => {
      const [barBox, navBox, rootBox] = [
        getBox(bar),
        getBox(nav),
        getBox(root),
      ];
      const rootEnd = rootBox.y + rootBox.height;
      return [
        Math.round(barBox.y + barBox.height - rootEnd),
        Math.round(navBox.y + navBox.height - rootEnd),
        Math.round(navBox.y - rootBox.y),
      ];
    })
    .toEqual([0, 0, 0]);
  await expect
    .poll(() => nav.element().scrollHeight - nav.element().clientHeight)
    .toBe(0);
});

// https://github.com/ariakit/ariakit/pull/7533#discussion_r4019535774
test("accepts data-open directly on the sidebar body", async () => {
  await selectScenario("geometry");
  const body = page.getByRole("navigation", {
    name: "Layout contents",
    includeHidden: true,
  });
  const toggle = page.getByRole("button", { name: "Toggle layout contents" });
  await expect.element(body).not.toHaveAttribute("data-open");
  await expect.element(body).not.toBeVisible();
  await toggle.click();
  await expect.element(body).toHaveAttribute("data-open", "");
  await expect.element(body).toBeVisible();
  await toggle.click();
  await expect.element(body).not.toHaveAttribute("data-open");
  await expect.element(body).not.toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7532
test("forwards sidebar props, padding and events to the landmark body", async () => {
  await selectScenario("geometry");
  const toggle = page.getByRole("button", { name: "Toggle layout navigation" });
  await toggle.click();
  const body = page.getByRole("navigation", { name: "Layout navigation" });
  const column = getSidebar("Layout navigation");
  await expect
    .element(toggle)
    .toHaveAttribute("aria-controls", body.element().getAttribute("id") ?? "");
  await expect.element(body).toHaveClass(/layout-navigation/);
  await expect.element(body).toHaveAttribute("title", "Navigation body");
  await expect
    .element(body)
    .toHaveAttribute("aria-describedby", "navigation-description");
  await expect.element(body).toHaveStyle("padding-left: 12px");
  await expect.element(column).not.toHaveAttribute("id");
  await expect.element(column).not.toHaveAttribute("aria-label");
  await expect.element(column).not.toHaveClass(/layout-navigation/);
  await body.getByRole("link", { name: "Layout section" }).click();
  await expect.element(page.getByText("Navigation selected")).toBeVisible();
});

describe("wide", () => {
  beforeEach(() => page.viewport(1280, 800));

  // https://github.com/ariakit/ariakit/issues/7532
  test("links a consumer toggle to the sidebar body without making it modal", async () => {
    const toggle = page.getByRole("button", { name: "Toggle sidebar" });
    const sidebar = getSidebar("Documentation");
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    await expect
      .element(toggle)
      .toHaveAttribute(
        "aria-controls",
        page
          .getByRole("navigation", { name: "Documentation" })
          .element()
          .getAttribute("id") ?? "",
      );
    // Nothing outside is inert, and Escape does nothing.
    await expect.element(page.getByRole("main")).not.toHaveAttribute("inert");
    sidebar.getByRole("link", { name: "Installation" }).element().focus();
    toggle.element().focus();
    await userEvent.keyboard("{Escape}");
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  });

  test("switches the fold and the compensation off together under reduced motion, whatever the inline duration", async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    await selectScenario("settings");
    const sidebar = getSidebar("Settings sections");
    const main = page.getByRole("main");
    await expect.element(sidebar).toHaveStyle("width: 192px");
    await page.getByRole("button", { name: "Toggle sidebar" }).click();
    // The shell asks for 600ms; the multiplier zeroes it.
    expect(sidebar.element().getAnimations().length).toBe(0);
    // The content grids animate the compensation.
    const body = main.getByCss(":scope > .ui-shell-main-body");
    expect(body.element().getAnimations().length).toBe(0);
    await expect.element(sidebar).toHaveStyle("width: 0px");
    await expect
      .element(
        page.getByRole("navigation", {
          name: "Settings sections",
          includeHidden: true,
        }),
      )
      .toHaveStyle("display: none");
  });

  test("runs the fold on the inline duration otherwise", async () => {
    await selectScenario("settings");
    const sidebar = getSidebar("Settings sections");
    await page.getByRole("button", { name: "Toggle sidebar" }).click();
    const durations = sidebar
      .element()
      .getAnimations()
      .map((animation) => {
        const timing = animation.effect?.getComputedTiming();
        return timing?.duration;
      });
    expect(durations).toContain(600);
    // The width must remain positive through the first 100ms of the 600ms fold;
    // an eventual state assertion cannot prove that interval.
    await new Promise((resolve) => setTimeout(resolve, 100));
    const width = sidebar.element().getBoundingClientRect().width;
    expect(width).toBeGreaterThan(0);
    await expect.element(sidebar).toHaveStyle("width: 0px");
  });

  test("keeps the icon and the default name on a toggle whose children are false", async () => {
    await selectScenario("settings");
    // Open by default: the conditional label is false.
    const toggle = page.getByRole("button", { name: "Toggle sidebar" });
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    await expect.element(toggle.getByCss("svg")).toHaveLength(1);
    await toggle.click();
    // Closed: the label is the content and the name.
    await expect
      .element(page.getByRole("button", { name: "Sections" }))
      .toHaveAttribute("aria-expanded", "false");
    await expect
      .element(page.getByRole("button", { name: "Toggle sidebar" }))
      .toHaveLength(0);
  });
});

for (const [width, scenario, name, sidebarWidth] of [
  [1600, "docs", "Documentation", "256px"],
  [1600, "docs", "On this page", "0px"],
  [700, "docs", "Documentation", "0px"],
  // A second column on the same side.
  [1600, "chat", "Channels", "256px"],
  // A data-open prop instead of open.
  [1600, "geometry", "Layout contents", "0px"],
] as const) {
  describe(`at ${width}px`, () => {
    beforeEach(() => page.viewport(width, 900));

    // https://github.com/ariakit/ariakit/issues/8147
    test(`keeps the ${name} sidebar in place when its panel arrives after the column`, async () => {
      await selectScenario(scenario);
      const sidebar = getSidebar(name);
      await expect
        .poll(() =>
          getComputedStyle(sidebar.element()).getPropertyValue("width"),
        )
        .toBe(sidebarWidth);
      const column = sidebar.element();
      const shell = column.parentElement;
      const panel = column.firstElementChild;
      const body = page.getByCss("main > .ui-shell-main-body").element();
      if (!shell || !panel) {
        throw new Error("Missing shell or sidebar panel");
      }
      // Resolving styles starts any transition that the change caused.
      const getTransitions = () =>
        [...column.getAnimations(), ...body.getAnimations()].map((animation) =>
          animation instanceof CSSTransition
            ? animation.transitionProperty
            : animation.id,
        );
      // Let transitions from the scenario change finish before sampling.
      await expect.poll(getTransitions).toEqual([]);
      // While HTML streams in, the parser can insert the column, pause before
      // its panel, and let the browser resolve styles in that gap. A reinserted
      // column has no earlier style to transition from.
      const next = column.nextSibling;
      column.remove();
      panel.remove();
      shell.insertBefore(column, next);
      const gap = getTransitions();
      column.append(panel);
      const arrival = getTransitions();
      expect({ gap, arrival }).toEqual({ gap: [], arrival: [] });
      await expect
        .poll(() =>
          getComputedStyle(sidebar.element()).getPropertyValue("width"),
        )
        .toBe(sidebarWidth);
    });
  });
}
