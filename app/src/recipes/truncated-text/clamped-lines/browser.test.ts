import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { hoverPastShowTimeout } from "#app/test-utils/browser/tooltip.ts";

const LONG_TITLE =
  "What three years of support tickets taught us about onboarding, pricing pages, and the emails that people actually read";

test("shows the full title only for a title that needs more lines", async () => {
  await hoverPastShowTimeout(
    page.getByRole("link", { name: "How we cut our build times in half" }),
  );
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  const link = page.getByRole("link", { name: LONG_TITLE });
  await hoverOver(link);
  await expect
    .element(page.getByRole("tooltip", { name: LONG_TITLE }))
    .toBeVisible();
});
