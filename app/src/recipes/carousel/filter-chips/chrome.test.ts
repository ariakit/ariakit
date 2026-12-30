import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("filters the roles from the chips in the row", async () => {
  const chips = page.getByRole("group", { name: "Filter by team" });
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("2 open roles");
  await chips.getByText("Research").click();
  await expect
    .element(chips.getByRole("checkbox", { name: "Research" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("3 open roles");
  await expect
    .element(page.getByRole("listitem").filter({ hasText: "User researcher" }))
    .toBeInTheDocument();
});
