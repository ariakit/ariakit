import { expect, test, describe } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

// Captures the bottom band of a button as tall as its frame radius, which holds
// the curve of rounded bottom corners.
async function captureCornerBand(button: Locator) {
  const radius = Number.parseFloat(
    getComputedStyle(button.element()).getPropertyValue("--ak-frame-radius"),
  );
  if (!(radius > 0)) {
    throw new Error("Missing frame radius");
  }
  const image = new Image();
  image.src =
    "data:image/png;base64," + (await button.screenshot({ save: false }));
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = Math.ceil(radius);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Missing 2D context");
  }
  context.drawImage(image, 0, canvas.height - image.height);
  return canvas.toDataURL();
}

// The hover surface of an open button fades out before its rounded bottom
// corners, so their curve doesn't show. The hover color is too faint for the
// visual capture, so this compares the pixels of the corner band.
test("keeps the open hover surface out of rounded bottom corners", async () => {
  await commands.emulateMedia({
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const button = page
    .getByRole("article", { name: "Default" })
    .getByRole("button", { name: "What is Ariakit?" });
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  button.element().scrollIntoView({ block: "center" });
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const plainButton = await button.screenshot({ save: false });
  const plainBand = await captureCornerBand(button);
  await hoverOver(button);
  // The hover surface shows on the rest of the button.
  await expect
    .poll(() => button.screenshot({ save: false }))
    .not.toBe(plainButton);
  const hoverBand = await captureCornerBand(button);
  expect(hoverBand).toBe(plainBand);
});

// A group squares the bottom corners of a member that is not the last one, so
// the hover surface of that member runs into its bottom band when open.
test("runs the open hover surface to the square corners of a group member", async () => {
  await commands.emulateMedia({
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const button = page
    .getByRole("article", { name: "Framed group" })
    .getByRole("button", { name: "Security" });
  await button.click();
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  button.element().scrollIntoView({ block: "center" });
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.poll(() => button.element().matches(":hover")).toBe(false);
  const plainBand = await captureCornerBand(button);
  await hoverOver(button);
  await expect.poll(() => captureCornerBand(button)).not.toBe(plainBand);
});

// https://github.com/ariakit/ariakit/issues/7478
test("keeps a trailing badge beside the label", async () => {
  const example = page.getByRole("article", { name: "Trailing badge" });
  const button = example.getByRole("button", { name: "Notifications 3" });
  await expect
    .element(button.getByCss(":scope > span").nth(1))
    .toHaveTextContent("3");
  await button.click();
  await expect
    .element(example.getByText("Three messages need your attention."))
    .not.toBeVisible();
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(example.getByText("Three messages need your attention."))
    .toBeVisible();
});

test("shares the open state of a controlled disclosure with an outside button", async () => {
  const example = page.getByRole("article", { name: "Controlled" });
  const toggle = example.getByRole("button", {
    name: "Toggle delivery details",
  });
  const button = example.getByRole("button", { name: "Delivery details" });
  const text = example.getByText(
    "Standard delivery takes three to five business days.",
  );
  const contentId = toggle.element().getAttribute("aria-controls");
  expect(contentId).toBeTruthy();
  await expect
    .element(button)
    .toHaveAttribute("aria-controls", contentId ?? "");
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect.element(text).not.toBeVisible();

  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  await expect.element(page.getByCss(`[id="${contentId}"]`)).toBeVisible();
  await expect.element(text).toBeVisible();

  await button.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect.element(text).not.toBeVisible();
});

test("labels and describes a button that has both", async () => {
  const button = page
    .getByRole("article", { name: "Description" })
    .getByRole("button", { name: "Billing" });
  await expect
    .element(button)
    .toHaveAccessibleDescription("Manage the cards on this account");
});

test("opens and closes group members independently", async () => {
  const group = page.getByRole("article", { name: "Group" });
  const change = group.getByRole("button", { name: "Can I change my plan?" });
  const refunds = group.getByRole("button", { name: "Do you offer refunds?" });
  await expect.element(change).toHaveAttribute("aria-expanded", "true");
  await expect.element(refunds).toHaveAttribute("aria-expanded", "false");
  await refunds.click();
  await expect.element(refunds).toHaveAttribute("aria-expanded", "true");
  await expect.element(change).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(group.getByText("We refund any payment made in the last 30 days."))
    .toBeVisible();
});

// Regression fixtures.
describe("disclosure button store", () => {
  for (const name of ["Project", "Team"]) {
    // https://github.com/ariakit/ariakit/pull/5240#discussion_r3973781692
    test(`keeps the ${name.toLowerCase()} button state in sync with its explicit store`, async () => {
      const fixture = page.getByRole("article", {
        name: "Disclosure button store",
      });
      const button = fixture.getByRole("button", { name: `${name} details` });
      await expect.element(button).toHaveAttribute("aria-expanded", "false");
      await expect.element(button).not.toHaveAttribute("data-open");
      await button.click();
      await expect.element(button).toHaveAttribute("aria-expanded", "true");
      await expect.element(button).toHaveAttribute("data-open", "true");
      await expect
        .element(fixture.getByText(`${name} details are available.`))
        .toBeVisible();
      await button.click();
      await expect.element(button).toHaveAttribute("aria-expanded", "false");
      await expect.element(button).not.toHaveAttribute("data-open");
      await expect
        .element(fixture.getByText(`${name} details are available.`))
        .not.toBeVisible();
    });
  }
});

describe("disclosure optional content", () => {
  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3974550076
  test("omits a false label while keeping the description", async () => {
    const fixture = page.getByRole("article", {
      name: "Disclosure optional content",
    });
    const button = fixture.getByRole("button", { name: "Optional title" });
    await expect.element(button).not.toHaveAttribute("aria-labelledby");
    // The description is the button's only content, so it names the button and
    // does not describe it with the same text again.
    await expect.element(button).toHaveAccessibleName("Optional title");
    await expect.element(button).not.toHaveAttribute("aria-describedby");
    await expect.element(button.getByCss("span[id]")).toHaveLength(1);
    await button.click();
    await expect.element(fixture.getByText("Optional settings")).toBeVisible();
  });

  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3974549543
  test("renders a zero icon before the label and the default indicator", async () => {
    const fixture = page.getByRole("article", {
      name: "Disclosure optional content",
    });
    const button = fixture.getByRole("button", { name: /Unread messages$/ });
    await expect.element(button).toHaveTextContent("0Unread messages");
    await expect
      .element(button.getByCss(":scope > span").first())
      .toHaveTextContent("0");
    await expect
      .element(button.getByCss(":scope > span").last())
      .toHaveAttribute("data-disclosure-indicator");
    await button.click();
    await expect.element(fixture.getByText("No unread messages")).toBeVisible();
  });

  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3974019389
  test("preserves a zero description and omits a false description", async () => {
    const fixture = page.getByRole("article", {
      name: "Disclosure optional content",
    });
    const button = fixture.getByRole("button", { name: "Pending requests" });
    await expect.element(button).toHaveAccessibleDescription("0");
    await expect.element(button).toHaveTextContent("Pending requests0");
    await button.click();
    await expect
      .element(fixture.getByText("No requests need review"))
      .toBeVisible();
    const archived = fixture.getByRole("button", { name: "Archived requests" });
    await expect.element(archived).not.toHaveAttribute("aria-describedby");
    await expect.element(archived).not.toHaveAttribute("aria-labelledby");
  });

  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3972224162
  test("omits optional headings without hiding the filters", async () => {
    const fixture = page.getByRole("article", {
      name: "Disclosure optional content",
    });
    const assignee = fixture.getByRole("combobox", { name: "Assignee" });
    // The combobox popover renders in a portal, outside the fixture. The
    // combobox remounts when the headings toggle, so its popover is looked up
    // again each time.
    const getPopover = () => {
      const id = assignee.element().getAttribute("aria-controls");
      return page.getByCss(`[id="${id}"]`);
    };
    await expect.element(assignee).toBeVisible();
    await expect
      .element(fixture.getByRole("combobox", { name: "Status" }))
      .toBeVisible();
    await expect
      .element(fixture.getByRole("button", { name: "" }))
      .toHaveLength(0);
    await expect
      .element(fixture.getByCss("label").filter({ hasText: /^$/ }))
      .toHaveLength(0);
    await assignee.click();
    const popover = getPopover();
    await expect
      .element(popover.getByRole("option", { name: "Alice" }))
      .toBeVisible();
    await expect
      .element(popover.getByRole("group"))
      .not.toHaveAttribute("aria-labelledby");
    assignee.element().focus();
    await userEvent.keyboard("{Escape}");
    await setChecked(
      fixture.getByRole("checkbox", { name: "Show filter headings" }),
      true,
    );
    await expect
      .element(fixture.getByRole("button", { name: "Project filters" }))
      .toBeVisible();
    await expect.element(assignee).not.toBeInTheDocument();
    await fixture.getByRole("button", { name: "Project filters" }).click();
    await expect.element(assignee).toBeVisible();
    await assignee.click();
    await expect
      .element(getPopover().getByRole("group", { name: "Team" }))
      .toBeVisible();
    assignee.element().focus();
    await userEvent.keyboard("{Escape}");
    await fixture.getByRole("button", { name: "0" }).click();
    await expect
      .element(fixture.getByText("No pending requests"))
      .toBeVisible();
  });

  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3972224487
  test("names a disclosure from its description without a missing label", async () => {
    const fixture = page.getByRole("article", {
      name: "Disclosure optional content",
    });
    const button = fixture.getByRole("button", { name: "Advanced options" });
    await expect.element(button).not.toHaveAttribute("aria-labelledby");
    // The description names the button, so describing it with the same text
    // would announce it twice.
    await expect.element(button).toHaveAccessibleName("Advanced options");
    await expect.element(button).not.toHaveAttribute("aria-describedby");
    await button.click();
    await expect.element(fixture.getByText("Advanced controls")).toBeVisible();
  });

  // Only a missing label may drop the description relationship. A caller's
  // aria-label names the button, so the description must still describe it.
  test("describes a description-only button that an aria-label names", async () => {
    const fixture = page.getByRole("article", {
      name: "Named description-only button",
    });
    const button = fixture.getByRole("button", { name: "Advanced filters" });
    await expect.element(button).toHaveAccessibleName("Advanced filters");
    await expect
      .element(button)
      .toHaveAccessibleDescription("Tune the results");
  });
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3998666934
test("keeps a consumer label component and description separate from the slots", async () => {
  const button = page.getByRole("button", { name: "Workspace members" });
  await expect
    .element(button)
    .toHaveAttribute("aria-labelledby", "workspace-members-label");
  await expect
    .element(button)
    .toHaveAccessibleDescription("People with access to this workspace");
  expect(button.element().children[2]).toHaveTextContent("4");
  await button.click();
  await expect
    .element(page.getByText("Invite a teammate or change a role."))
    .not.toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3998666934
test("accepts label props with fragment content and adjacent slots", async () => {
  const button = page.getByRole("button", { name: "Invitation details" });
  await expect
    .element(button)
    .toHaveAttribute("aria-labelledby", "invitation-label");
  await expect
    .element(button)
    .toHaveAccessibleDescription("Review workspace invitations");
  expect(button.element().children[2]).toHaveTextContent("2");
  await button.click();
  await expect
    .element(page.getByText("Two invitations need review"))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3998666934
test("renders a zero label and omits a false label without wrapping row children", async () => {
  const box = page.getByRole("article", { name: "Explicit labels" });
  const button = box.getByRole("button", { name: "0" });
  await expect
    .element(button)
    .toHaveAccessibleDescription("Pending invitations");
  await button.click();
  await expect
    .element(page.getByText("No invitations need review"))
    .toBeVisible();
  const members = box.getByRole("button", { name: "Show invited members" });
  await expect.element(members).not.toHaveAttribute("aria-labelledby");
  await expect
    .element(members)
    .toHaveAccessibleDescription("Members waiting for access");
  expect(
    members.element().querySelectorAll(":scope > .ui-disclosure-button-slot"),
  ).toHaveLength(1);
});

// https://github.com/ariakit/ariakit/pull/7494#discussion_r3998773048
test("keeps a bare fragment label separate from its description and badge", async () => {
  const button = page.getByRole("button", { name: "Account settings" });
  await expect
    .element(button)
    .toHaveAccessibleDescription("Manage your profile");
  expect(
    button.element().querySelector(":scope > .ui-disclosure-button-slot"),
  ).toHaveTextContent("3");
  await button.click();
  await expect.element(page.getByText("Update account settings")).toBeVisible();
});
