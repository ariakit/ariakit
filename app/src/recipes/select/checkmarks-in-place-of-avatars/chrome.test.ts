import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getPlace } from "#app/test-utils/browser/ariakit-ui.ts";

const select = page.getByRole("combobox", { name: "Who can see it" });

function getOption(name: string) {
  const option = page.getByRole("option", { name });
  const [avatar, check] = [0, 1].map((index) =>
    option.getByCss(".ui-avatar").nth(index),
  );
  if (!avatar || !check) throw new Error("The option has no pictures");
  return { option, avatar, check };
}

test("turns the avatar of a chosen person into a checkmark", async () => {
  await expect.element(select).toMatchTextContent("Lina and Omar");
  await select.click();
  const lina = getOption("Lina Osei");
  await expect.element(lina.check).toBeVisible();
  await expect.element(lina.avatar).not.toBeVisible();

  const hana = getOption("Hana Kobayashi");
  await expect.element(hana.avatar).toBeVisible();
  await expect.element(hana.check).not.toBeVisible();
  await hana.option.click();
  await expect.element(hana.option).toHaveAttribute("aria-selected", "true");
  await expect.element(hana.avatar).not.toBeVisible();
  // The checkmark grows to the size of an avatar, in the same place.
  const sam = getOption("Sam Ortega");
  await expect
    .poll(() => getPlace(hana.check, hana.option))
    .toEqual(getPlace(sam.avatar, sam.option));
  // People can pick several persons, so the popup stays open.
  await expect.element(page.getByRole("listbox")).toHaveAttribute("data-open");
  await expect.element(select).toMatchTextContent("Lina and 2 others");
});

test("says that nobody else can see the album", async () => {
  await select.click();
  for (const name of ["Lina Osei", "Omar Reyes"]) {
    const { option, avatar } = getOption(name);
    await option.click();
    await expect.element(avatar).toBeVisible();
  }
  await expect.element(select).toMatchTextContent("Only you");
});
