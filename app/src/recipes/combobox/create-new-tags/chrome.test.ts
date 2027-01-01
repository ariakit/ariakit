import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

const input = page.getByRole("combobox", { name: "Keywords" });

function getKeywords() {
  return page
    .getByRole("listbox", { name: "Keywords" })
    .first()
    .getByRole("option")
    .elements()
    .map((element) => element.textContent);
}

test("adds a popular keyword", async () => {
  await input.click();
  await userEvent.keyboard("photo{Enter}");
  await expect.poll(getKeywords).toEqual(["travel", "coast", "photography"]);
  await expect.element(input).toHaveValue("");
});

test("creates a keyword from the text", async () => {
  await input.click();
  await userEvent.keyboard("Night  Trains");
  await page.getByRole("option", { name: "Create “night trains”" }).click();
  await expect.poll(getKeywords).toEqual(["travel", "coast", "night trains"]);
  await userEvent.keyboard("ski{Enter}");
  await expect
    .poll(getKeywords)
    .toEqual(["travel", "coast", "night trains", "ski"]);
});

test("ends a keyword at a comma and never adds it twice", async () => {
  await input.click();
  await userEvent.keyboard("Slow Food,");
  await expect.poll(getKeywords).toEqual(["travel", "coast", "slow food"]);
  await userEvent.keyboard("TRAVEL,");
  await expect.element(input).toHaveValue("");
  expect(getKeywords()).toEqual(["travel", "coast", "slow food"]);
});

test("stops at five keywords until one goes away", async () => {
  await input.click();
  await userEvent.keyboard("one,two,three,");
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("That’s the limit.");
  await userEvent.keyboard("four");
  await expect.element(input).toHaveValue("");
  await userEvent.keyboard("{Backspace}");
  await expect.poll(getKeywords).toEqual(["travel", "coast", "one", "two"]);
  await userEvent.keyboard("four{Enter}");
  await expect
    .poll(getKeywords)
    .toEqual(["travel", "coast", "one", "two", "four"]);
});

testClipboard(
  "keeps a text editable when a pasted keyword is the last one",
  async ({ clipboard }) => {
    await clipboard.writeText("trains, packing");
    await input.click();
    await userEvent.keyboard("one,two,fo");
    await userEvent.paste();
    await expect
      .poll(getKeywords)
      .toEqual(["travel", "coast", "one", "two", "trains"]);
    await expect.element(input).toHaveValue("fo");
    await userEvent.keyboard("{Backspace}{Backspace}");
    await expect.element(input).toHaveValue("");
    await userEvent.keyboard("four");
    await expect.element(input).toHaveValue("");
  },
);

test("doesn't publish the post with a text that is no keyword", async () => {
  const onSubmit = vi.fn();
  const form = page.getByRole("form", { name: "New post" });
  form.element().addEventListener("submit", onSubmit);
  await input.click();
  await userEvent.keyboard("coast{Enter}");
  await expect.element(input).toHaveValue("coast");
  expect(onSubmit).not.toHaveBeenCalled();
  // Nor does it add slow travel for a keyword that is already there.
  await input.fill("travel");
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("travel");
  expect(onSubmit).not.toHaveBeenCalled();
  expect(getKeywords()).toEqual(["travel", "coast"]);
});

testClipboard(
  "splits a pasted text at commas and lines",
  async ({ clipboard }) => {
    await clipboard.writeText("trains,\nslow food\npacking");
    await input.click();
    await userEvent.paste();
    await expect
      .poll(getKeywords)
      .toEqual(["travel", "coast", "trains", "slow food", "packing"]);
  },
);
