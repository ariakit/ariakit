import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { setChecked, flushFrames } from "#app/test-utils/browser.ts";

test("paints the first placeholders of a nested root at once", async () => {
  const showComments = page.getByRole("button", { name: "Show comments" });
  // The button is content of the outer root, so the outer root has shown its
  // content once it is visible.
  await expect.element(showComments).toBeVisible();
  // The comments request stays pending, so their placeholders stay.
  await setChecked(
    page.getByRole("checkbox", { name: "Keep loading comments" }),
    true,
  );
  await showComments.click();
  const comments = page.getByRole("region", { name: "Comments" });
  await expect.element(comments).toHaveAttribute("aria-busy", "true");
  // The placeholders are hidden from assistive technologies, and only the
  // pending marker tells whether they are painted.
  await expect.element(page.getByCss("[data-pending]")).toHaveLength(0);
  // The shimmer and the fades are animations, and no other page state tells
  // which ones run.
  const getAnimationNames = () => [
    ...new Set(
      comments
        .element()
        .getAnimations({ subtree: true })
        .map((animation) =>
          animation instanceof CSSAnimation
            ? animation.animationName
            : animation.constructor.name,
        ),
    ),
  ];
  await expect.poll(getAnimationNames).toContain("ui-skeleton-shimmer");
  // A fade that draws the placeholders would start in the frame after they
  // render, and no page state tracks that frame.
  await flushFrames();
  expect(getAnimationNames()).toEqual(["ui-skeleton-shimmer"]);
  // A placeholder that stays transparent with no animation is not painted
  // either.
  await expect
    .element(comments.getByCss("[aria-hidden='true']").first())
    .toHaveStyle("opacity: 1");
});
