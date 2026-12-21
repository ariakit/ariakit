import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getDisclosureParts } from "../ariakit-ui-disclosure/disclosure.test-helper.ts";

test("describes the value of a progress marker", async () => {
  const row = page
    .getByRole("article", { name: "Checklist" })
    .getByRole("listitem")
    .filter({ hasText: "Collect the replies" });
  const marker = row.getByRole("img", { name: "Unchecked" });
  await expect.element(marker).toHaveAccessibleDescription("65% complete");

  const done = page
    .getByRole("article", { name: "Checklist" })
    .getByRole("listitem")
    .filter({ hasText: "Book the venue" });
  await expect
    .element(done.getByRole("img", { name: "Checked" }))
    .toHaveAccessibleDescription("");
});

test("describes the value of a standalone progress marker", async () => {
  const entry = page
    .getByRole("article", { name: "Status legend" })
    .getByText("In progress");
  await expect
    .element(entry.getByRole("img", { name: "Unchecked" }))
    .toHaveAccessibleDescription("70% complete");
});

// Sections mode used to match only h1 to h4, so the deep sections box needs
// headings at level five to cover the rhythm that its capture shows.
test("nests the deep sections headings at level five", async () => {
  await expect
    .element(
      page
        .getByRole("article", { name: "Deep sections" })
        .getByRole("heading", { name: "Two-factor sign-in", level: 5 }),
    )
    .toBeVisible();
  await expect
    .element(
      page
        .getByRole("article", { name: "Sections" })
        .getByRole("heading", { name: "Account", level: 3 }),
    )
    .toBeVisible();
});

// Regression fixtures.
// https://github.com/ariakit/ariakit/pull/5240#discussion_r3973584702
test("omits a conditional list button without hiding its content", async () => {
  const scope = page.getByRole("article", {
    name: "list-disclosure-optional-button",
  });
  await expect.element(scope.getByText("Review assigned issues")).toBeVisible();
  await expect.element(scope.getByRole("button", { name: "" })).toHaveLength(0);

  await setChecked(
    scope.getByRole("checkbox", { name: "Show task headings" }),
    true,
  );
  await expect
    .element(scope.getByRole("button", { name: "Project tasks" }))
    .toBeVisible();
  await expect
    .element(scope.getByText("Review assigned issues"))
    .not.toBeVisible();
  await scope.getByRole("button", { name: "Project tasks" }).click();
  await expect.element(scope.getByText("Review assigned issues")).toBeVisible();
  await scope.getByRole("button", { name: "Project tasks" }).click();
  await expect
    .element(scope.getByText("Review assigned issues"))
    .not.toBeVisible();

  await setChecked(
    scope.getByRole("checkbox", { name: "Show task headings" }),
    false,
  );
  await expect.element(scope.getByText("Review assigned issues")).toBeVisible();
  await expect
    .element(scope.getByRole("button", { name: "Project tasks" }))
    .toHaveLength(0);
  await expect.element(scope.getByRole("button", { name: "" })).toHaveLength(0);
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3973584702
test("keeps zero as a list button label", async () => {
  const scope = page.getByRole("article", {
    name: "list-disclosure-optional-button",
  });
  const button = scope.getByRole("button", { name: "0" });
  await expect.element(button).toBeVisible();
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await button.click();
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  await expect.element(scope.getByText("No pending tasks")).toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3973781710
test("uses progress as the default check state and preserves explicit values", async () => {
  const scope = page.getByRole("article", { name: "list-item-marker-checked" });
  const completed = scope.getByRole("list", { name: "Completed progress" });
  const unchecked = scope.getByRole("list", {
    name: "Explicit unchecked state",
  });
  const checked = scope.getByRole("list", { name: "Explicit checked state" });
  await expect
    .element(completed.getByRole("img", { name: "Checked" }))
    .toBeVisible();
  await expect
    .element(unchecked.getByRole("img", { name: "Unchecked" }))
    .toBeVisible();
  await expect
    .element(checked.getByRole("img", { name: "Checked" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/8439#discussion_r4570792640
test("leaves out the button marker of a disclosure without a marker", async () => {
  const box = page.getByRole("article", {
    name: "Disclosure without a marker",
  });
  // The other rows of the list keep their markers, which also shows that the
  // list rendered before the check for the missing marker.
  const row = box
    .getByRole("listitem")
    .filter({ hasText: "Keyboard shortcuts" });
  await expect.element(row.getByCss(".ui-list-item-marker")).toHaveLength(1);
  const button = box.getByRole("button", { name: "Right-to-left layouts" });
  await expect.element(button).toBeVisible();
  await expect.element(button.getByCss(".ui-list-item-marker")).toHaveLength(0);
});

// https://github.com/ariakit/ariakit/issues/7553
test("starts a row's open content past its marker when the marker leads", async () => {
  const box = page.getByRole("article", { name: "Leading marker" });
  const getStart = (locator: Locator) =>
    locator.element().getBoundingClientRect().left;
  const getEnd = (locator: Locator) =>
    locator.element().getBoundingClientRect().right;
  const leadingMarker = box
    .getByRole("button", { name: "Version 3.0" })
    .getByCss(".ui-list-item-marker");
  const plainMarker = box
    .getByRole("button", { name: "Version 2.9" })
    .getByCss(".ui-list-item-marker");
  const leadingText = box.getByText("Menus can open on hover.");
  const plainText = box.getByText("Dialogs keep focus in nested frames.");
  await expect.element(leadingText).toBeVisible();
  await expect.element(plainText).toBeVisible();
  await expect
    .poll(() => getStart(leadingText) - getEnd(leadingMarker))
    .toBeGreaterThanOrEqual(0);
  await expect
    .poll(() => getStart(plainText) - getEnd(plainMarker))
    .toBeLessThan(0);
});

test("keeps the name and the description of markers whose props are undefined", async () => {
  const box = page.getByRole("article", {
    name: "Markers with optional props",
  });
  await expect.element(box.getByRole("img", { name: "Checked" })).toBeVisible();
  await expect
    .element(box.getByRole("img", { name: "Unchecked" }))
    .toHaveAccessibleDescription("50% complete");
});

// https://github.com/ariakit/ariakit/issues/7553
test("lets a list disclosure count its marker as a leading slot", async () => {
  const list = page.getByRole("article", { name: "Leading marker" });
  const { root: leading } = getDisclosureParts(
    list.getByRole("button", { name: "Version 3.0" }).element(),
  );
  const { root: plain } = getDisclosureParts(
    list.getByRole("button", { name: "Version 2.9" }).element(),
  );
  await expect
    .element(plain)
    .toHaveAttribute(
      "style",
      "--frame-padding: var(--list-item-padding); --disclosure-ps: var(--list-disclosure-indent); --disclosure-icon: 0;",
    );
  await expect
    .element(leading)
    .toHaveAttribute(
      "style",
      "--frame-padding: var(--list-item-padding); --disclosure-ps: var(--list-disclosure-indent); --disclosure-icon: 1;",
    );
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3995263562
test("keeps a disclosure badge beside the label without a description", async () => {
  const button = page.getByRole("button", { name: "Project tasks 3" });
  expect(
    Array.from(button.element().children).filter(
      (child) => child.textContent === "3",
    ),
  ).toHaveLength(1);
  await button.click();
  await expect
    .element(page.getByText("Manage project tasks"))
    .not.toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3998666934
test("keeps a disclosure badge beside a consumer label component with a description", async () => {
  const button = page.getByRole("button", { name: "Team tasks" });
  await expect
    .element(button)
    .toHaveAttribute("aria-labelledby", "list-tasks-label");
  await expect
    .element(button)
    .toHaveAccessibleDescription("All tasks in this workspace");
  expect(
    Array.from(button.element().children).filter(
      (child) => child.textContent === "3",
    ),
  ).toHaveLength(1);
  await button.click();
  await expect.element(page.getByText("Manage team tasks")).not.toBeVisible();
});
// The checked marker remains part of a plain disclosure label when a
// description supplies separate name and description relationships.
test("keeps a disclosure step's checked state in its name", async () => {
  const button = page.getByRole("button", {
    name: "Checked Connect the repository",
  });
  await expect.element(button).toHaveAccessibleDescription("Done on Monday");
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3998773048
test("keeps a bare fragment label separate from its description and badge", async () => {
  const button = page.getByRole("button", { name: "Checked Account tasks" });
  await expect
    .element(button)
    .toHaveAccessibleDescription("Manage account tasks");
  expect(
    button.element().querySelector(":scope > .ui-disclosure-button-slot"),
  ).toMatchTextContent("3");
  await button.click();
  await expect.element(page.getByText("Update account tasks")).toBeVisible();
});

for (const [name, state, description] of [
  ["Repository connection", "Checked", ""],
  ["Environment setup", "Unchecked", "50% complete"],
  ["Workspace access", "Checked", ""],
  ["Account sync", "Unchecked", "25% complete"],
] as const) {
  // https://github.com/ariakit/ariakit/pull/7494#discussion_r3998773052
  test(`keeps the status marker without a label: ${name}`, async () => {
    const button = page
      .getByRole("article", { name: "Disclosure status" })
      .getByRole("button", { name });
    const marker = button.getByRole("img", { name: state });
    await expect.element(marker).toBeVisible();
    await expect.element(marker).toHaveAccessibleDescription(description);
  });
}
