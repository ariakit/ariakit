import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the full title in the name of each link", async () => {
  const pages = page.getByRole("region", { name: "Pinned pages" });
  await expect
    .element(
      pages.getByRole("link", {
        name: "Pricing experiments for the self-serve plan",
      }),
    )
    .toBeInTheDocument();
  await expect
    .element(
      pages.getByRole("link", {
        name: "Runbook for the reporting database migration",
      }),
    )
    .toBeInTheDocument();
});
