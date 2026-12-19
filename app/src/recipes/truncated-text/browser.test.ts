import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { hoverPastShowTimeout } from "#app/test-utils/browser/tooltip.ts";

const LONG_TITLE = "Pricing experiments for the self-serve plan";

test("shows the full title only for a link that cuts it off", async () => {
  await hoverPastShowTimeout(
    page.getByRole("link", { name: "Launch checklist" }),
  );
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  const link = page.getByRole("link", { name: LONG_TITLE });
  await hoverOver(link);
  await expect
    .element(page.getByRole("tooltip", { name: LONG_TITLE }))
    .toBeVisible();
});

test("turns the tooltip off and on as the panel resizes", async () => {
  const panel = page.getByRole("region", { name: "Pinned pages" });
  const link = page.getByRole("link", { name: LONG_TITLE });
  // The resize handle is native, so the test sets the width that dragging the
  // handle sets.
  panel.element().style.width = "40rem";
  await hoverPastShowTimeout(link);
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  panel.element().style.width = "";
  // The tooltip shows on the next hover, so the pointer leaves and comes back.
  await page
    .getByRole("region", { name: "Pinned pages" })
    .hover({ position: { x: 4, y: 4 } });
  await link.hover();
  await expect
    .element(page.getByRole("tooltip", { name: LONG_TITLE }))
    .toBeVisible();
});
