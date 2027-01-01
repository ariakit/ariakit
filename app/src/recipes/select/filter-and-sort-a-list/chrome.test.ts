import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getPlace } from "#app/test-utils/browser/ariakit-ui.ts";

const difficulty = page.getByRole("combobox", { name: "Difficulty" });
const sort = page.getByRole("combobox", { name: "Sort by" });
const card = page.getByRole("region", { name: "Trails" });
const trails = page.getByRole("list", { name: "Trails" });

function getOption(name: string) {
  // An option of a filter also has the number of its trails.
  return page.getByRole("option", { name, exact: false });
}

async function expectTrails(names: string[]) {
  const items = trails.getByRole("listitem");
  await expect.element(items).toHaveLength(names.length);
  for (const [index, name] of names.entries()) {
    await expect.element(items.nth(index)).toMatchTextContent(name);
  }
}

test("filters by several difficulties while the rest stays in place", async () => {
  await expect.element(difficulty).toMatchTextContent("Any difficulty");
  const popup = page.getByRole("listbox");
  const cardPlace = getPlace(card, card);
  const selectWidth = getPlace(difficulty, card).width;
  await difficulty.click();
  await getOption("Hard").click();
  await expectTrails(["Cloud Peak", "North Ridge"]);
  await expect.element(difficulty).toMatchTextContent("Hard");
  await expect.element(page.getByRole("status")).toHaveTextContent("2 of 5");
  // The select is shorter with this text, and the popup isn't.
  expect(getPlace(difficulty, card).width).toBeLessThan(selectWidth - 20);
  const popupPlace = getPlace(popup, card);
  expect(popupPlace.width).toBeGreaterThan(selectWidth);

  await getOption("Moderate").click();
  await expectTrails(["Green Pass", "Cloud Peak", "North Ridge"]);
  await expect.element(difficulty).toMatchTextContent("2 difficulties");
  expect(getPlace(popup, card)).toEqual(popupPlace);
  expect(getPlace(card, card)).toEqual(cardPlace);

  await getOption("Hard").click();
  await getOption("Moderate").click();
  await expect.element(difficulty).toMatchTextContent("Any difficulty");
  await expect.element(trails.getByRole("listitem")).toHaveLength(5);
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(difficulty).toHaveFocus();
});

test("sorts the trails", async () => {
  await sort.click();
  await getOption("Longest first").click();
  // One sort order is enough, so the popup closes.
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(sort).toMatchTextContent("Longest first");
  await expectTrails([
    "North Ridge",
    "Cloud Peak",
    "Green Pass",
    "Old Mill Woods",
    "Heron Lake Loop",
  ]);
});
