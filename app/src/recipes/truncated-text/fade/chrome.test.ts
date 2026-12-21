import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the full title in the name of each button", async () => {
  const tabs = page.getByRole("region", { name: "Open tabs" });
  await expect
    .element(
      tabs.getByRole("button", {
        name: "Quarterly planning: goals, owners, and open questions for the team",
      }),
    )
    .toBeInTheDocument();
  await expect
    .element(
      tabs.getByRole("button", {
        name: "Changelog draft for the new billing settings and invoices page",
      }),
    )
    .toBeInTheDocument();
});
