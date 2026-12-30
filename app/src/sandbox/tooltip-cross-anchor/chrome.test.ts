import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const midwayToShowTimeout = 250;
const pastShowTimeout = 600;

// In Safari, the click and Shift+Tab route below doesn't move focus to the Bold
// anchor, so this keyboard test only runs in Chrome.
// https://github.com/ariakit/ariakit/issues/8093
test("unmarks a leaving tooltip that reopens on keyboard focus", async () => {
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const bold = page.getByRole("button", { name: "Bold" });
  const boldTooltip = page.getByRole("tooltip", { name: "Bold tooltip" });

  bold.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await bold.hover();
  await expect.element(boldTooltip).toHaveStyle("opacity: 1");

  // Bold starts its normal 2s exit transition in the gap, and Italic replaces
  // it. Bold stays mounted until that exit transition would have ended.
  const box = bold.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + box.width + 20, y: box.y + box.height / 2 },
  });
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  await page.getByRole("button", { name: "Italic" }).click();
  await expect
    .element(page.getByRole("tooltip", { name: "Italic tooltip" }))
    .toHaveAttribute("data-instant");
  await expect.element(boldTooltip).toHaveAttribute("data-instant");

  // Moving focus away from Italic's anchor leaves no tooltip active, so Bold
  // reopens on focus while it's still mounted.
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  await userEvent.tab({ shift: true });
  await expect.element(bold).toHaveFocus();
  await expect.element(boldTooltip).toHaveAttribute("data-open");
  await expect.element(boldTooltip).not.toHaveAttribute("data-instant");
});

test("doesn't show when the pointer leaves the anchor before the show timeout", async () => {
  const anchor = page.getByRole("button", { name: "First anchor" });
  const tooltip = page.getByRole("tooltip", { name: "First tooltip" });
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await anchor.hover();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  // The tooltip is closed all along, so no state shows that the show timeout of
  // 500ms, which the sandbox sets, passed.
  await new Promise((resolve) => setTimeout(resolve, pastShowTimeout));
  await expect.element(tooltip).not.toBeInTheDocument();

  // The timeout starts again when the pointer comes back.
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
});

test("shows another tooltip immediately while one is active", async () => {
  const firstAnchorButton = page.getByRole("button", { name: "First anchor" });
  const firstTooltip = page.getByRole("tooltip", { name: "First tooltip" });
  const secondTooltip = page.getByRole("tooltip", { name: "Second tooltip" });

  await userEvent.pointer({ coords: { x: 0, y: 0 } });

  await firstAnchorButton.hover();
  await expect.element(firstTooltip).toBeVisible();

  await page.getByRole("button", { name: "Second anchor" }).hover();
  await expect
    .element(secondTooltip, {
      timeout: midwayToShowTimeout,
    })
    .toBeVisible();
  await expect.element(firstTooltip).not.toBeInTheDocument();

  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(secondTooltip).not.toBeInTheDocument();

  // This must be greater than skipTimeout and less than showTimeout.
  await new Promise((resolve) => setTimeout(resolve, midwayToShowTimeout));
  await firstAnchorButton.hover();
  await new Promise((resolve) => setTimeout(resolve, midwayToShowTimeout));
  await expect.element(firstTooltip).not.toBeInTheDocument();
  await expect.element(firstTooltip).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8093
// https://github.com/ariakit/ariakit/pull/8098#discussion_r4373430734
test("marks the replaced tooltip when a leaving tooltip reopens", async () => {
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const bold = page.getByRole("button", { name: "Bold" });
  const boldTooltip = page.getByRole("tooltip", { name: "Bold tooltip" });
  const italicTooltip = page.getByRole("tooltip", { name: "Italic tooltip" });

  bold.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await bold.hover();
  await expect.element(boldTooltip).toHaveStyle("opacity: 1");

  // Bold starts its normal 2s exit transition in the gap, and Italic replaces
  // it. Bold stays mounted until that exit transition would have ended.
  const box = bold.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + box.width + 20, y: box.y + box.height / 2 },
  });
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  await page.getByRole("button", { name: "Italic" }).hover();
  await expect.element(italicTooltip).toHaveAttribute("data-instant");

  // Bold reopens at once while it's still mounted, so it replaces Italic.
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  await bold.hover();
  await expect.element(boldTooltip).toHaveAttribute("data-open");
  await expect.element(boldTooltip).toHaveAttribute("data-instant");
  // The style rule for data-instant skips the 2s exit transition of Italic.
  await expect
    .element(italicTooltip, { timeout: 1000 })
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8093
// https://github.com/ariakit/ariakit/pull/8098#discussion_r4373450940
test("unmarks a leaving tooltip that reopens after the normal delay", async () => {
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const bold = page.getByRole("button", { name: "Bold" });
  const boldTooltip = page.getByRole("tooltip", { name: "Bold tooltip" });
  const italicTooltip = page.getByRole("tooltip", { name: "Italic tooltip" });

  bold.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await bold.hover();
  await expect.element(boldTooltip).toHaveStyle("opacity: 1");

  // Bold starts its normal 2s exit transition in the gap, and Italic replaces
  // it. Bold stays mounted until that exit transition would have ended.
  const box = bold.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + box.width + 20, y: box.y + box.height / 2 },
  });
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  await page.getByRole("button", { name: "Italic" }).click();
  await expect.element(italicTooltip).toHaveAttribute("data-instant");
  await expect.element(boldTooltip).toHaveAttribute("data-instant");

  // Italic's anchor loses focus, so no tooltip is active anymore, and Bold
  // reopens after the normal delay while it's still mounted.
  await userEvent.pointer({ coords: { x: 5, y: 5 }, keys: "[MouseLeft]" });
  await expect.element(italicTooltip).not.toHaveAttribute("data-open");
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  await bold.hover();
  await expect.element(boldTooltip).toHaveAttribute("data-open");
  await expect.element(boldTooltip).not.toHaveAttribute("data-instant");
});

// https://github.com/ariakit/ariakit/issues/8093
// https://github.com/ariakit/ariakit/pull/8098#discussion_r4373818540
test("marks a tooltip that reopens at once on its own anchor", async () => {
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const bold = page.getByRole("button", { name: "Bold" });
  const boldTooltip = page.getByRole("tooltip", { name: "Bold tooltip" });

  bold.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await bold.hover();
  await expect.element(boldTooltip).toHaveStyle("opacity: 1");
  await expect.element(boldTooltip).not.toHaveAttribute("data-instant");

  // Bold hides on its own in the gap, so it's still the active tooltip and
  // reopens at once when the pointer returns within the skip window.
  const box = bold.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + box.width + 20, y: box.y + box.height / 2 },
  });
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  await expect.element(boldTooltip).not.toHaveAttribute("data-instant");
  await bold.hover();
  await expect.element(boldTooltip).toHaveAttribute("data-open");
  await expect.element(boldTooltip).toHaveAttribute("data-instant");
});

// https://github.com/ariakit/ariakit/issues/8093
// https://github.com/ariakit/ariakit/pull/8098#discussion_r4373888333
test("replaces the active tooltip when a leaving tooltip reopens on focus", async () => {
  // Start in keyboard modality before the pointer moves without pressing a
  // button.
  await userEvent.keyboard("{Escape}");
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const bold = page.getByRole("button", { name: "Bold" });
  const boldTooltip = page.getByRole("tooltip", { name: "Bold tooltip" });
  const italicTooltip = page.getByRole("tooltip", { name: "Italic tooltip" });

  bold.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await bold.hover();
  await expect.element(boldTooltip).toHaveStyle("opacity: 1");

  // Bold starts its normal 2s exit transition in the gap, and Italic replaces
  // it. Bold stays mounted until that exit transition would have ended.
  const box = bold.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + box.width + 20, y: box.y + box.height / 2 },
  });
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  await page.getByRole("button", { name: "Italic" }).hover();
  await expect.element(italicTooltip).toHaveAttribute("data-instant");
  // An unmounted Italic counts as hidden.
  const italicOpacity = () => {
    const tooltip = italicTooltip.query();
    return tooltip ? Number(getComputedStyle(tooltip).opacity) : 0;
  };
  // Italic's 2s enter transition must be well underway, so a normal exit
  // transition would take a while to hide it.
  await expect.poll(italicOpacity, { interval: 50 }).toBeGreaterThan(0.5);

  // Without a pointer press, focus is still visible, so focusing Bold reopens
  // its tooltip while it's still mounted, and it replaces Italic.
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  bold.element().focus();
  await expect.element(boldTooltip).toHaveAttribute("data-open");
  // Focus moving to Bold can start Italic's normal exit transition first.
  // Either way, the style rule for data-instant hides Italic at once.
  await expect.poll(italicOpacity, { interval: 50, timeout: 400 }).toBe(0);
  // Focus shows tooltips at once anyway, so this isn't the skip window.
  await expect.element(boldTooltip).not.toHaveAttribute("data-instant");
});

// https://github.com/ariakit/ariakit/issues/8093
// https://github.com/ariakit/ariakit/pull/8098#discussion_r4373888338
test("keeps a delayed tooltip unmarked when another tooltip shows during the delay", async () => {
  // Start in keyboard modality before the pointer moves without pressing a
  // button.
  await userEvent.keyboard("{Escape}");
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const bold = page.getByRole("button", { name: "Bold" });
  const boldTooltip = page.getByRole("tooltip", { name: "Bold tooltip" });
  const italicTooltip = page.getByRole("tooltip", { name: "Italic tooltip" });

  bold.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await bold.hover();
  // Without a pointer press, focus is still visible, so focusing Italic shows
  // its tooltip at once while Bold still waits for its show delay.
  page.getByRole("button", { name: "Italic" }).element().focus();
  await expect.element(italicTooltip).toHaveAttribute("data-open");
  await expect.element(boldTooltip).toHaveAttribute("data-open");
  await expect.element(boldTooltip).not.toHaveAttribute("data-instant");
  // Bold still replaces Italic, so the style rule for data-instant skips the 2s
  // exit transition of Italic.
  await expect
    .element(italicTooltip, { timeout: 1000 })
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8093
// https://github.com/ariakit/ariakit/pull/8098#discussion_r4374041355
test("keeps the mark on a replaced tooltip when its anchor unmounts", async () => {
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const strikethrough = page.getByRole("button", { name: "Strikethrough" });
  // The accessible role query stops matching this tooltip once its anchor
  // unmounts, although the tooltip element stays mounted while it leaves.
  const strikethroughTooltip = page.getByCss("[role=tooltip]").filter({
    hasText: "Strikethrough tooltip",
  });

  strikethrough
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await strikethrough.hover();
  await expect.element(strikethroughTooltip).toHaveStyle("opacity: 1");

  // Strikethrough starts its normal 2s exit transition in the gap, and
  // Underline replaces it. Strikethrough stays mounted until that exit
  // transition would have ended.
  const box = strikethrough.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x - 20, y: box.y + box.height / 2 },
  });
  await expect.element(strikethroughTooltip).toHaveAttribute("data-leave");
  await page.getByRole("button", { name: "Underline" }).hover();
  await expect.element(strikethroughTooltip).toHaveAttribute("data-instant");

  // Removing the anchor with the keyboard doesn't hide the tooltip, which is
  // still leaving because Underline replaced it.
  page.getByRole("button", { name: "Remove strikethrough" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(strikethrough).toHaveLength(0);
  await expect.element(strikethroughTooltip).toHaveAttribute("data-leave");
  await expect.element(strikethroughTooltip).toHaveAttribute("data-instant");
});

// https://github.com/ariakit/ariakit/issues/8093
test("unmarks a tooltip that hides on its own after its anchor unmounts", async () => {
  const underlineButton = page.getByRole("button", { name: "Underline" });

  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const strikethrough = page.getByRole("button", { name: "Strikethrough" });
  // The accessible role query stops matching this tooltip once its anchor
  // unmounts, although the tooltip element stays mounted while it leaves.
  const strikethroughTooltip = page.getByCss("[role=tooltip]").filter({
    hasText: "Strikethrough tooltip",
  });

  underlineButton
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await underlineButton.hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Underline tooltip" }))
    .toBeVisible();
  await strikethrough.hover();
  await expect.element(strikethroughTooltip).toHaveAttribute("data-instant");

  // Clicking the anchor unmounts it, and the tooltip stays open until the
  // pointer moves away. Then it hides on its own and runs its exit transition.
  await strikethrough.click();
  await expect.element(strikethrough).toHaveLength(0);
  await expect.element(strikethroughTooltip).toHaveAttribute("data-open");
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(strikethroughTooltip).toHaveAttribute("data-leave");
  // A skipped exit transition would hide the tooltip at once, and its mark
  // would only go away after that.
  await expect.element(strikethroughTooltip).toBeVisible();
  await expect
    .element(strikethroughTooltip)
    .not.toHaveAttribute("data-instant");
});
