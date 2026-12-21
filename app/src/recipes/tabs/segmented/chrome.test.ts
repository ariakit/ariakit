import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("changes the stats with the selected time range", async () => {
  await expect
    .element(page.getByRole("tabpanel", { name: "Week" }))
    .toMatchTextContent("8,912");
  await page.getByRole("tab", { name: "Month" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Month" }))
    .toMatchTextContent("36,450");
  await expect
    .element(page.getByRole("tabpanel", { name: "Week" }))
    .toHaveLength(0);
  await userEvent.keyboard("{Home}");
  await expect.element(page.getByRole("tab", { name: "Day" })).toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Day" }))
    .toMatchTextContent("1,204");
});
