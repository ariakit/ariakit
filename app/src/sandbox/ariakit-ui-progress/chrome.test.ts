import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

// Whether the element itself, not something painted over it, is what the
// pointer reaches at its center. Hit testing only covers the viewport.
function isHitAtCenter(element: Locator) {
  const node = element.element();
  node.scrollIntoView({ block: "nearest", inline: "nearest" });
  const rect = node.getBoundingClientRect();
  const hit = node.ownerDocument.elementFromPoint(
    rect.x + rect.width / 2,
    rect.y + rect.height / 2,
  );
  return !!hit && node.contains(hit);
}

// The disc that paints the parent surface back over the center of the ring used
// to paint over the label too, and the arc's box, whose mask hit testing
// ignores, took the pointer.
test("lets the pointer reach the label in the middle of a ring", async () => {
  for (const { box, name, label } of [
    { box: "Ring with label", name: "Photo backup", label: "70%" },
    { box: "Ring on a brand layer", name: "Course progress", label: "60%" },
  ]) {
    const ring = page
      .getByRole("article", { name: box })
      .getByRole("progressbar", { name });
    const text = ring.getByText(label);
    await expect.element(text).toBeVisible();
    expect(isHitAtCenter(text)).toBe(true);
  }
});

// Regression fixtures.
test("moves the bar and the ring to each new value", async () => {
  const scope = page.getByRole("article", { name: "Value change" });
  const bar = scope.getByRole("progressbar", { name: "Build bar" });
  const ring = scope.getByRole("progressbar", { name: "Build ring" });

  await expect.element(bar).toHaveAttribute("aria-valuenow", "0.2");
  await expect.element(ring).toHaveAttribute("aria-valuenow", "0.2");

  await scope.getByRole("button", { name: "Advance" }).click();
  await expect.element(bar).toHaveAttribute("aria-valuenow", "0.5");
  await expect.element(ring).toHaveAttribute("aria-valuenow", "0.5");

  await scope.getByRole("button", { name: "Advance" }).click();
  await scope.getByRole("button", { name: "Advance" }).click();
  await expect.element(bar).toHaveAttribute("aria-valuenow", "1");
  await expect.element(ring).toHaveAttribute("aria-valuenow", "1");

  await scope.getByRole("button", { name: "Reset" }).click();
  await expect.element(bar).toHaveAttribute("aria-valuenow", "0");
  await expect.element(ring).toHaveAttribute("aria-valuenow", "0");
  await expect
    .element(scope.getByRole("button", { name: "Advance" }))
    .toBeVisible();
});
