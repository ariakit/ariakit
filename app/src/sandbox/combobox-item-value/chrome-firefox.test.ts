import { expect, test } from "vitest";
import type { Locator } from "vitest/browser";
import { page, userEvent } from "vitest/browser";

// "Resume.pdf" with combining acute accents on the "e"s, that is, stored in
// decomposed (NFD) form.
const decomposedResume = "Re\u0301sume\u0301.pdf";

function getPartTexts(item: Locator, selector: string) {
  return item
    .getByCss(selector)
    .elements()
    .map((part) => part.textContent);
}

// Reproduces https://github.com/ariakit/ariakit/issues/6298
test("renders overlapping matches without duplicated text", async () => {
  await userEvent.type(
    page.getByRole("combobox", { name: "Search files" }),
    "ana",
  );

  const option = page.getByRole("option", { name: "Banana.txt" });
  await expect.element(option).toBeVisible();
  await expect.element(option).toHaveTextContent("Banana.txt");
  expect(getPartTexts(option, "[data-user-value]")).toEqual(["anana"]);

  const normalizedEmptyValue = page.getByRole("status", {
    name: "Normalized empty value",
  });
  expect(normalizedEmptyValue.element().textContent).toBe("Cafe");
  expect(getPartTexts(normalizedEmptyValue, "[data-user-value]")).toEqual([]);
});

// Reproduces https://github.com/ariakit/ariakit/issues/6329
test("highlights only the typed syllable in Hangul item values", async () => {
  await userEvent.type(
    page.getByRole("combobox", { name: "Search files" }),
    "사",
  );

  const option = page.getByRole("option", { name: "사과.txt" });
  await expect.element(option).toBeVisible();
  await expect.element(option).toHaveTextContent("사과.txt");
  expect(getPartTexts(option, "[data-user-value]")).toEqual(["사"]);
  expect(getPartTexts(option, "[data-autocomplete-value]")).toEqual(["과.txt"]);
});

test("highlights only the typed kana in item values with dakuten", async () => {
  await userEvent.type(
    page.getByRole("combobox", { name: "Search files" }),
    "ガ",
  );

  const option = page.getByRole("option", { name: "ガラス.txt" });
  await expect.element(option).toBeVisible();
  await expect.element(option).toHaveTextContent("ガラス.txt");
  expect(getPartTexts(option, "[data-user-value]")).toEqual(["ガ"]);
  expect(getPartTexts(option, "[data-autocomplete-value]")).toEqual([
    "ラス.txt",
  ]);
});

test("keeps combining marks attached in decomposed item values", async () => {
  await userEvent.type(
    page.getByRole("combobox", { name: "Search files" }),
    "sum",
  );

  const option = page.getByRole("option", { name: decomposedResume });
  await expect.element(option).toBeVisible();
  await expect.element(option).toHaveTextContent(decomposedResume);
  expect(getPartTexts(option, "[data-user-value]")).toEqual(["sum"]);
  expect(getPartTexts(option, "[data-autocomplete-value]")).toEqual([
    "Re\u0301",
    "e\u0301.pdf",
  ]);
});

test("renders a single autocomplete span for normalized-empty input", async () => {
  // A lone combining mark normalizes to an empty string, which must not produce
  // highlights but must keep the autocomplete span structure.
  await userEvent.type(
    page.getByRole("combobox", { name: "Search files" }),
    "\u0301",
  );

  const option = page.getByRole("option", { name: "notes.txt" });
  await expect.element(option).toBeVisible();
  await expect.element(option).toHaveTextContent("notes.txt");
  expect(getPartTexts(option, "[data-user-value]")).toEqual([]);
  expect(getPartTexts(option, "[data-autocomplete-value]")).toEqual([
    "notes.txt",
  ]);
});

test("does not highlight characters the input only partially matches", async () => {
  // A lone medial jamo matches only a fragment of the decomposed 사 syllable,
  // which must not highlight the whole character.
  await userEvent.type(
    page.getByRole("combobox", { name: "Search files" }),
    "\u1161",
  );

  const option = page.getByRole("option", { name: "사과.txt" });
  await expect.element(option).toBeVisible();
  await expect.element(option).toHaveTextContent("사과.txt");
  expect(getPartTexts(option, "[data-user-value]")).toEqual([]);
  expect(getPartTexts(option, "[data-autocomplete-value]")).toEqual([
    "사과.txt",
  ]);
});

test("collapses partial matches next to removed combining marks", async () => {
  const markedApple = "사\u0301과.txt";
  const output = page.getByRole("status", {
    name: "Partial match with combining mark",
  });
  expect(output.element().textContent).toBe(markedApple);
  expect(getPartTexts(output, "[data-user-value]")).toEqual([]);
  expect(getPartTexts(output, "[data-autocomplete-value]")).toEqual([
    markedApple,
  ]);
});

test("highlights a character fully covered by overlapping partial matches", async () => {
  const output = page.getByRole("status", { name: "Union of partial matches" });
  expect(output.element().textContent).toBe("각");
  expect(getPartTexts(output, "[data-user-value]")).toEqual(["각"]);
  expect(getPartTexts(output, "[data-autocomplete-value]")).toEqual([]);
});

test("highlights diacritic-insensitive matches in decomposed item values", async () => {
  await userEvent.type(
    page.getByRole("combobox", { name: "Search files" }),
    "resume",
  );

  const option = page.getByRole("option", { name: decomposedResume });
  await expect.element(option).toBeVisible();
  await expect.element(option).toHaveTextContent(decomposedResume);
  expect(getPartTexts(option, "[data-user-value]")).toEqual([
    "Re\u0301sume\u0301",
  ]);
  expect(getPartTexts(option, "[data-autocomplete-value]")).toEqual([".pdf"]);
});
