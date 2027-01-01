import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getPlace } from "#app/test-utils/browser/ariakit-ui.ts";

const card = page.getByRole("region", { name: "Task" });
const status = page.getByRole("combobox", { name: "Status" });
const assignee = page.getByRole("combobox", { name: "Assignee" });

test("shows the person of the option in the button without the note", async () => {
  await expect.element(assignee).toMatchTextContent("Lina Osei");
  await assignee.click();
  const option = page.getByRole("option", { name: /^Hana Kobayashi/ });
  await expect.element(option).toMatchTextContent("No open tasks");
  await option.click();
  await expect.element(assignee).toMatchTextContent("Hana Kobayashi");
  await expect.element(assignee).not.toMatchTextContent("No open tasks");
  // The initials repeat the name, so screen readers skip them.
  await expect.element(assignee).toHaveAccessibleName("Assignee");
  await expect.element(assignee.getByText("HK")).toBeVisible();
});

test("keeps both selects in place when a value changes", async () => {
  const getPlaces = () =>
    [status, assignee].map((locator) => getPlace(locator, card));
  const places = getPlaces();
  await status.click();
  await page.getByRole("option", { name: "Done" }).click();
  await expect.element(status).toMatchTextContent("Done");
  expect(getPlaces()).toEqual(places);
});
