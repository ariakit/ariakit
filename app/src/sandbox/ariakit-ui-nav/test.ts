import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { addStyle, examples, setChecked } from "#app/test-utils/browser.ts";
import {
  getBox,
  expectMedia,
  hoverOver,
  inkAlpha,
} from "#app/test-utils/browser/ariakit-ui.ts";
import {
  getClassTokens,
  getDisclosureParts,
} from "../ariakit-ui-disclosure/disclosure.test-helper.ts";

// On a dark layer an idle row dims its label, and the ink inherits into the
// icon slot, so the icon dims with it. A hovered or current row brings both
// back to full strength.
test("dims a row's icon with its label on a dark layer", async () => {
  await commands.emulateMedia({ colorScheme: "dark" });
  await expectMedia("(prefers-color-scheme: dark)");
  const nav = page.getByRole("navigation", { name: "Icons" });
  const idle = nav.getByRole("link", { name: "Getting started" });
  const idleAlpha = inkAlpha(idle);
  expect(idleAlpha).toBeLessThan(1);
  expect(inkAlpha(idle.getByCss("svg"))).toBe(idleAlpha);

  const current = nav.getByRole("link", { name: /^Accessibility/ });
  expect(inkAlpha(current)).toBe(1);
  expect(inkAlpha(current.getByCss("svg"))).toBe(1);

  await hoverOver(idle);
  await expect.poll(() => inkAlpha(idle)).toBe(1);
  await expect.poll(() => inkAlpha(idle.getByCss("svg"))).toBe(1);
});

// https://github.com/ariakit/ariakit/issues/7579
test("scales the text of a badge in the icon column like the other nav badges", async () => {
  const nav = page.getByRole("navigation", { name: "Badges and avatars" });
  const fontSize = (locator: Locator) =>
    getComputedStyle(locator.element()).fontSize;
  const rowSize = fontSize(nav.getByRole("link", { name: /Notifications/ }));
  const badgeSize = fontSize(nav.getByText("3"));
  expect(Number.parseFloat(badgeSize)).toBeLessThan(Number.parseFloat(rowSize));
  await expect
    .poll(() =>
      getComputedStyle(nav.getByText("12").element()).getPropertyValue(
        "font-size",
      ),
    )
    .toBe(badgeSize);
  await expect
    .poll(() =>
      getComputedStyle(nav.getByText("9").element()).getPropertyValue(
        "font-size",
      ),
    )
    .toBe(badgeSize);
});

test("marks only the link that matches the current URL", async () => {
  const rows = page.getByRole("navigation", { name: "Rows" });
  await expect
    .element(rows.getByRole("link", { name: "Installation" }))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(rows.getByRole("link", { name: "Overview" }))
    .not.toHaveAttribute("aria-current");
  await expect
    .element(rows.getByRole("link", { name: "Usage" }))
    .not.toHaveAttribute("aria-current");
  // A link to a part of the current page is not the current page.
  await expect
    .element(rows.getByRole("link", { name: "Options" }))
    .not.toHaveAttribute("aria-current");

  // A placeholder link has no destination, so it stays out of the tab order.
  const roadmap = rows.getByRole("link", { name: "Roadmap" });
  await expect.element(roadmap).toHaveAttribute("aria-disabled", "true");
  await expect.element(roadmap).not.toHaveAttribute("href");
  rows.getByRole("link", { name: "Usage" }).element().focus();
  await userEvent.tab();
  await expect.element(roadmap).not.toHaveFocus();
});

test("opens the section that holds the current link", async () => {
  const nav = page.getByRole("navigation", { name: "Disclosures" });
  await expect
    .element(nav.getByRole("button", { name: "Getting started" }))
    .toHaveAttribute("aria-expanded", "true");
  await expect
    .element(nav.getByRole("button", { name: "Styling" }))
    .toHaveAttribute("aria-expanded", "true");
  await expect
    .element(nav.getByRole("button", { name: "Composition" }))
    .toHaveAttribute("aria-expanded", "false");
  const current = nav.getByCss("[aria-current='page']");
  await expect.element(current).toHaveAccessibleName("Introduction");
  await expect.element(current).toBeVisible();
  await expect
    .element(current)
    .toHaveAttribute("href", "/docs/styling/introduction");
});

test("opens every section around a deep current link", async () => {
  const nav = page.getByRole("navigation", { name: "Nested disclosures" });
  await expect
    .element(nav.getByRole("button", { name: "Components" }))
    .toHaveAttribute("aria-expanded", "true");
  await expect
    .element(nav.getByRole("button", { name: "Forms" }))
    .toHaveAttribute("aria-expanded", "true");
  const checkbox = nav.getByRole("link", { name: "Checkbox" });
  await expect.element(checkbox).toHaveAttribute("aria-current", "page");
  await expect.element(checkbox).toBeVisible();
});

// Regression fixtures.
// https://github.com/ariakit/ariakit/pull/5240#discussion_r3974552687
test("omits a conditional navigation button without hiding its links", async () => {
  const fixture = page.getByRole("article", {
    name: "Optional navigation headings",
  });
  const navigation = fixture.getByRole("navigation", {
    name: "Workspace navigation",
  });
  await expect
    .element(navigation.getByRole("link", { name: "Workspace members" }))
    .toBeVisible();
  await expect
    .element(navigation.getByRole("link", { name: "Workspace settings" }))
    .toBeVisible();
  await expect.element(navigation.getByRole("button")).toHaveLength(0);

  await setChecked(
    fixture.getByRole("checkbox", { name: "Show navigation headings" }),
    true,
  );
  const button = navigation.getByRole("button", { name: "Workspace pages" });
  await expect.element(button).toBeVisible();
  await expect.element(navigation.getByRole("button")).toHaveLength(1);
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect
    .element(navigation.getByRole("link", { name: "Workspace members" }))
    .not.toBeInTheDocument();
  await button.click();
  await expect
    .element(navigation.getByRole("link", { name: "Workspace members" }))
    .toBeVisible();
  await expect
    .element(navigation.getByRole("link", { name: "Workspace settings" }))
    .toBeVisible();
  await button.click();
  await expect
    .element(navigation.getByRole("link", { name: "Workspace members" }))
    .not.toBeInTheDocument();

  await setChecked(
    fixture.getByRole("checkbox", { name: "Show navigation headings" }),
    false,
  );
  await expect
    .element(navigation.getByRole("link", { name: "Workspace members" }))
    .toBeVisible();
  await expect
    .element(navigation.getByRole("link", { name: "Workspace settings" }))
    .toBeVisible();
  await expect.element(navigation.getByRole("button")).toHaveLength(0);
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3974552687
test("keeps zero as a navigation button label", async () => {
  const navigation = page.getByRole("navigation", {
    name: "Invitation navigation",
  });
  const button = navigation.getByRole("button", { name: "0" });
  await expect.element(button).toBeVisible();
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect
    .element(navigation.getByRole("link", { name: "Invitation settings" }))
    .not.toBeInTheDocument();
  await button.click();
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(navigation.getByRole("link", { name: "Invitation settings" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3973584695
test("uses the explicit navigation button and content without extra controls", async () => {
  const navigation = page.getByRole("navigation", {
    name: "Project navigation",
  });
  const button = navigation.getByRole("button", { name: "Project pages" });
  await expect.element(button).toBeVisible();
  await expect.element(navigation.getByRole("button")).toHaveLength(1);
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect
    .element(navigation.getByRole("link", { name: "All projects" }))
    .not.toBeInTheDocument();

  await button.click();
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(navigation.getByRole("link", { name: "All projects" }))
    .toBeVisible();
  await expect.element(navigation.getByRole("button")).toHaveLength(1);

  await button.click();
  await expect
    .element(navigation.getByRole("link", { name: "All projects" }))
    .not.toBeInTheDocument();
  await expect.element(button).toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3972223511
test("keeps a dialog closed when its navigation contains the current page", async () => {
  const fixture = page.getByRole("article", {
    name: "Current page in a dialog",
  });
  const disclosure = fixture.getByRole("button", {
    name: "Open navigation dialog",
  });
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "false");
  // The dialog renders in a portal, outside the fixture.
  await expect
    .element(page.getByRole("dialog", { name: "Navigation dialog" }))
    .not.toBeInTheDocument();

  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Navigation dialog" });
  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog.getByRole("link", { name: "Documentation" }))
    .toHaveAttribute("aria-current", "page");

  await dialog.getByRole("button", { name: "Close navigation dialog" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Navigation dialog" }))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3972223511
test("opens the current page's navigation group across an unrelated provider", async () => {
  const fixture = page.getByRole("article", {
    name: "Section across an unrelated provider",
  });
  await expect
    .element(fixture.getByRole("button", { name: "Account pages" }))
    .toHaveAttribute("aria-expanded", "true");
  await expect
    .element(fixture.getByRole("link", { name: "Account overview" }))
    .toBeVisible();
  await expect
    .element(fixture.getByRole("button", { name: "Open account settings" }))
    .toHaveAttribute("aria-expanded", "false");
  // The dialog renders in a portal, outside the fixture.
  await expect
    .element(page.getByRole("dialog", { name: "Account settings" }))
    .not.toBeInTheDocument();

  await fixture.getByRole("button", { name: "Open account settings" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Account settings" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7537
test(
  "follows only the current link when idle links carry an empty or false aria-current",
  examples("Empty, false, and unknown current values"),
  async () => {
    const nav = page.getByRole("navigation", {
      name: "Empty, false, and unknown current values",
    });
    // Every link renders a bar, and only the current one shows it.
    const bar = nav.getByCss(".ui-bar:visible");
    const overview = nav.getByRole("link", { name: "Overview" });
    const themes = nav.getByRole("link", { name: "Themes" });
    const tokens = nav.getByRole("link", { name: "Tokens" });
    const changelog = nav.getByRole("link", { name: "Changelog" });
    const styling = nav.getByRole("button", { name: "Styling" });
    const barEdges = () => {
      const box = getBox(bar);
      return {
        middle: box.y + box.height / 2,
        start: box.x,
        center: box.x + box.width / 2,
      };
    };
    nav.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    // Idle links drop to the normal weight; the current link keeps the heavier
    // weight of a button.
    await expect.element(overview).toHaveAttribute("aria-current", "active");
    await expect.element(themes).toHaveAttribute("aria-current", "");
    await expect.element(tokens).toHaveAttribute("aria-current", "false");
    await expect.element(changelog).toHaveAttribute("aria-current", "false");
    await expect.element(overview).not.toHaveStyle("font-weight: 400");
    for (const link of [themes, tokens, changelog]) {
      await expect.element(link).toHaveStyle("font-weight: 400");
    }
    // No row of the section is current, and Changelog is not current either, so
    // the bar marks Overview. The edge bar starts on the navigation edge, in
    // the default padding before the row.
    const overviewBox = getBox(overview);
    const navBox = getBox(nav);
    await expect
      .poll(() => barEdges().middle)
      .toBeCloseTo(overviewBox.y + overviewBox.height / 2, 0);
    await expect.poll(() => barEdges().start).toBeCloseTo(navBox.x, 0);
    expect(overviewBox.x - navBox.x).toBeGreaterThan(0);
    // The token on Themes counts as current, so the bar moves onto the guide
    // line, which runs down the center of the section's icon.
    await themes.click();
    await expect.element(themes).toHaveAttribute("aria-current", "active");
    await expect.element(themes).not.toHaveStyle("font-weight: 400");
    for (const link of [overview, tokens, changelog]) {
      await expect.element(link).toHaveStyle("font-weight: 400");
    }
    const themesBox = getBox(themes);
    const iconBox = getBox(styling.getByCss(".ui-slot-frame-slot").first());
    await expect
      .poll(() => barEdges().middle)
      .toBeCloseTo(themesBox.y + themesBox.height / 2, 0);
    await expect
      .poll(() => barEdges().center)
      .toBeCloseTo(iconBox.x + iconBox.width / 2, 0);
    // The closed section hides the current row with its bar, and neither the
    // empty value on Overview nor the false one on Changelog counts, so no bar
    // shows.
    await styling.click();
    await expect.element(styling).toHaveAttribute("aria-expanded", "false");
    await expect.element(bar).toHaveLength(0);
  },
);

test("moves the bar to the new current link when idle links carry an empty aria-current", async () => {
  // The travel time is a custom property. A long one keeps the bar on its way
  // while the test reads it.
  addStyle(":root { --glider-duration: 30s; }");
  const nav = page.getByRole("navigation", {
    name: "Empty, false, and unknown current values",
  });
  const changelog = nav.getByRole("link", { name: "Changelog" });
  await changelog.click();
  await expect.element(changelog).toHaveAttribute("aria-current", "active");
  // Overview and Themes now carry an empty value, which is not current, so the
  // bar has one link to travel to.
  await expect.element(nav).toHaveAttribute("data-bar-traveling");
});

// https://github.com/ariakit/ariakit/issues/8584
test("draws the traveling bar above list disclosure content and its guide", async () => {
  // Keep the bar on its way while the test checks its stacking order.
  addStyle(":root { --glider-duration: 30s; }");
  const nav = page.getByRole("navigation", {
    name: "List disclosure guide bar",
  });
  const stateButton = nav.getByRole("button", { name: "State" });
  const derivedState = nav.getByRole("link", { name: "Derived state" });
  await derivedState.click();
  await expect.element(derivedState).toHaveAttribute("aria-current", "page");
  await expect.element(nav).toHaveAttribute("data-bar-traveling");
  const contentId = stateButton.element().getAttribute("aria-controls");
  if (!contentId) throw new Error("Missing disclosure content ID");
  const node = nav.element();
  const content = document.getElementById(contentId);
  const disclosure = content?.parentElement;
  const button = disclosure?.querySelector(".ui-list-disclosure-button");
  const marker = disclosure?.querySelector(".ui-list-item-marker");
  if (!content || !disclosure || !button || !marker) {
    throw new Error("Missing list disclosure elements");
  }
  const travelerStyle = getComputedStyle(node, "::after");
  const stacking = {
    travelerContent: travelerStyle.content,
    travelerZ: Number.parseInt(travelerStyle.zIndex, 10),
    contentZ: Number.parseInt(getComputedStyle(content).zIndex, 10),
    disclosureZ: getComputedStyle(disclosure).zIndex,
    buttonZ: Number.parseInt(getComputedStyle(button).zIndex, 10),
    markerZ: Number.parseInt(getComputedStyle(marker).zIndex, 10),
  };
  expect(stacking.travelerContent).not.toBe("none");
  // The disclosure root has no stacking context of its own, so its content and
  // nav::after compete in the nav's stacking context. Since nav::after comes
  // after all children in tree order, an equal or higher z-index paints it
  // above the content and its ::before guide, while staying below the chapter
  // button and marker.
  expect(stacking.disclosureZ).toBe("auto");
  expect(stacking.travelerZ).toBeGreaterThanOrEqual(stacking.contentZ);
  expect(stacking.travelerZ).toBeLessThan(stacking.buttonZ);
  expect(stacking.travelerZ).toBeLessThan(stacking.markerZ);
});

// https://github.com/ariakit/ariakit/issues/7553
test("renders every nav row without repeated or important gap classes", () => {
  const buttons = page
    .getByRole("button")
    .elements()
    .filter((button) => button.parentElement?.matches(".ui-nav-disclosure"));
  expect(buttons).not.toHaveLength(0);
  const rows: Element[] = [
    page
      .getByRole("navigation", { name: "Command row" })
      .getByRole("button", { name: /^Search/ })
      .element(),
  ];
  for (const button of buttons) {
    const { root, body } = getDisclosureParts(button);
    rows.push(root, button, body);
  }
  for (const element of rows) {
    const tokens = getClassTokens(element);
    expect(tokens).toEqual([...new Set(tokens)]);
    expect(
      tokens.filter((token) => token.startsWith("gap-") && token.endsWith("!")),
    ).toEqual([]);
  }
});

// https://github.com/ariakit/ariakit/issues/7553
test("lets a nav disclosure override the defaults of its row", async () => {
  const nav = page.getByRole("navigation", { name: "Row overrides" });
  const { root: account } = getDisclosureParts(
    nav.getByRole("button", { name: "Account" }).element(),
  );
  const { root: settings } = getDisclosureParts(
    nav.getByRole("button", { name: "Settings" }).element(),
  );
  await expect.element(account).toHaveClass("ak-frame-lg");
  await expect
    .element(account)
    .toHaveAttribute(
      "style",
      "--frame-padding: var(--list-item-padding); --disclosure-gap: var(--nav-row-gap, calc(var(--spacing) * 3)); --disclosure-body-offset: var(--list-gap, calc(var(--spacing) * 1));",
    );
  await expect.element(settings).toHaveClass("ak-frame-none");
  await expect.element(settings).not.toHaveClass("ak-frame-lg");
  await expect
    .element(settings)
    .toHaveAttribute(
      "style",
      "--frame-padding: var(--list-item-padding); --disclosure-gap: var(--nav-row-gap, calc(var(--spacing) * 3)); --disclosure-body-offset: calc(var(--spacing) * (3));",
    );
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3995263562
test("keeps a disclosure badge beside the label without a description", async () => {
  const button = page.getByRole("button", { name: "Project pages 3" });
  expect(
    Array.from(button.element().children).filter(
      (child) => child.textContent === "3",
    ),
  ).toHaveLength(1);
  const link = page
    .getByRole("link", { name: "Manage project pages" })
    .element();
  await button.click();
  await expect.element(link).not.toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3998666934
test("keeps a disclosure badge beside a consumer label component with a description", async () => {
  const button = page.getByRole("button", { name: "Team pages" });
  await expect
    .element(button)
    .toHaveAttribute("aria-labelledby", "nav-pages-label");
  await expect
    .element(button)
    .toHaveAccessibleDescription("All pages in this workspace");
  expect(
    Array.from(button.element().children).filter(
      (child) => child.textContent === "3",
    ),
  ).toHaveLength(1);
  const link = page.getByRole("link", { name: "Manage team pages" }).element();
  await button.click();
  await expect.element(link).not.toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3998773048
test("keeps a bare fragment label separate from its description and badge", async () => {
  const button = page
    .getByRole("article", { name: "Disclosure badges" })
    .getByRole("button", { name: "Account pages" });
  await expect
    .element(button)
    .toHaveAccessibleDescription("Manage account pages");
  // The chevron that leads the row is a slot too, so the badge is found by its
  // text.
  const badges = Array.from(
    button.element().querySelectorAll(":scope > .ui-slot-frame-slot"),
  ).filter((slot) => slot.textContent === "3");
  expect(badges).toHaveLength(1);
  await button.click();
  await expect.element(page.getByText("Update account pages")).toBeVisible();
});

test("names a link by its label and describes it by its description", async () => {
  const nav = page.getByRole("navigation", { name: "Link descriptions" });
  const link = nav.getByRole("link", {
    name: "Workspace settings and preferences",
  });
  await expect.element(link).toHaveAttribute("href", "#settings");
  await expect.element(link).toHaveAccessibleDescription("Members and billing");
});

test("describes a link by its description without ids", async () => {
  const nav = page.getByRole("navigation", { name: "Link descriptions" });
  const inbox = nav.getByRole("link", { name: "Inbox 4" });
  await expect
    .element(inbox)
    .toHaveAccessibleDescription(
      "Messages that wait for a reply from you or your team",
    );
  await expect
    .element(nav.getByRole("link", { name: "Releases" }))
    .toHaveAccessibleDescription("2 drafts");
});

test("describes a link whose wrapper forwards an undefined description id", async () => {
  const nav = page.getByRole("navigation", {
    name: "Forwarded link descriptions",
  });
  await expect
    .element(nav.getByRole("link", { name: "Guides" }))
    .toHaveAccessibleDescription("Install and set up the library");
});

test("renders nested Nav rows without a landmark unless they have a name", () => {
  const workspace = page.getByRole("navigation", { name: "Workspace" });
  const nested = workspace.getByRole("navigation").elements();
  expect(nested).toEqual([
    workspace.getByRole("navigation", { name: "Pinned" }).element(),
  ]);
  expect(
    workspace.getByRole("link", { name: "Drafts" }).element().closest("nav"),
  ).toBe(workspace.element());
});

test("skips the landmark of a Nav with landmark set to false", () => {
  const link = page.getByRole("link", { name: "Recent search" });
  expect(link.element().closest("nav, [role='navigation']")).toBeNull();
  expect(link.element().closest(".ui-nav")).toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8327
test("renders the scroll buttons of a horizontal navigation outside the landmark", async () => {
  const nav = page.getByRole("navigation", { name: "Project pages" });
  const root = nav.element().parentElement;
  if (!root) throw new Error("Missing navigation root");
  for (const label of ["Scroll backward", "Scroll forward"]) {
    await expect
      .element(
        page
          .elementLocator(root)
          .getByRole("button", { name: label, includeHidden: true }),
      )
      .toBeInTheDocument();
    await expect
      .element(nav.getByRole("button", { name: label, includeHidden: true }))
      .not.toBeInTheDocument();
  }
});
