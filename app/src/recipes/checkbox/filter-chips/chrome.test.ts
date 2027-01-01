import { expect, test } from "vitest";
import { page } from "vitest/browser";

function getHikes() {
  return page
    .getByRole("listitem")
    .elements()
    .map((item) => item.querySelector("p")?.textContent);
}

function getChipBoxes() {
  const group = page.getByRole("group", { name: "Filters" }).element();
  return Array.from(group.querySelectorAll("label"), (chip) => {
    const { x, y, width, height } = chip.getBoundingClientRect();
    return { x, y, width, height };
  });
}

test("shows the hikes that match all checked chips", async () => {
  const group = page.getByRole("group", { name: "Filters" });
  const status = page.getByRole("status");
  await expect
    .element(group.getByRole("checkbox", { name: "Easy" }))
    .toBeChecked();
  await expect.element(status).toMatchTextContent("3 hikes");
  expect(getHikes()).toEqual(["Emerald Lake", "Tall Pines", "Old Jetty"]);
  await group.getByText("Loop").click();
  await expect.element(status).toMatchTextContent(/^1 hike$/);
  expect(getHikes()).toEqual(["Emerald Lake"]);
});

test("keeps every chip in its place", async () => {
  const group = page.getByRole("group", { name: "Filters" });
  const status = page.getByRole("status");
  const boxes = getChipBoxes();
  expect(boxes).toHaveLength(4);
  for (const [name, count] of [
    ["Dogs", "2 hikes"],
    ["Loop", "0 hikes"],
    ["Easy", "1 hike"],
    ["Dogs", "2 hikes"],
    ["Loop", "4 hikes"],
  ] as const) {
    await group.getByText(name).click();
    await expect.element(status).toMatchTextContent(count);
    expect(getChipBoxes()).toEqual(boxes);
  }
});

test("clears the filters when no hike matches", async () => {
  const group = page.getByRole("group", { name: "Filters" });
  await group.getByText("Loop").click();
  await group.getByText("Dogs").click();
  await expect
    .element(page.getByText("No hike has all of this."))
    .toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect.element(page.getByRole("status")).toMatchTextContent("4 hikes");
  await expect
    .element(group.getByRole("checkbox", { name: "Easy" }))
    .not.toBeChecked();
  // The button is gone, so the focus can't stay on it.
  await expect
    .element(group.getByRole("checkbox", { name: "Easy" }))
    .toHaveFocus();
});
