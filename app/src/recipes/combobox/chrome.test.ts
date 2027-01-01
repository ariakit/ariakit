import { beforeEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox", { name: "To" });
// The popups are outside of the card.
const card = page.getByRole("region", { name: "Flight" });

function getOption(city: string) {
  return page.getByRole("option", { name: new RegExp(`^${city}`) });
}

// The list follows the text a moment later, so wait for it before a key that
// uses the list.
async function typeAndFilter(text: string, count: number) {
  await userEvent.keyboard(text);
  await expect.element(page.getByRole("option")).toHaveLength(count);
}

// Most tests start from an empty field with its popup closed.
beforeEach(async () => {
  await input.clear();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});

test("completes the first match inline while a person types", async () => {
  await typeAndFilter("m", 6);
  await expect.element(input).toHaveValue("madrid");
  await expect.element(input).toHaveSelection("adrid");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("Mexico City");
  await expect.element(input).toHaveSelection("");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(input).toHaveValue("madrid");
  await expect.element(input).toHaveSelection("adrid");
  await userEvent.keyboard("x");
  await expect.element(input).toHaveValue("mx");
  await expect.element(input).toHaveSelection("");
  await userEvent.keyboard("{Backspace}{Backspace}t");
  await expect.element(input).toHaveValue("tokyo");
  await expect.element(input).toHaveSelection("okyo");
  await userEvent.keyboard("{Backspace}o");
  await expect.element(input).toHaveValue("tokyo");
  await expect.element(input).toHaveSelection("kyo");
});

test("moves through the airports with the arrow keys", async () => {
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("Amsterdam");
  await expect.element(input).toHaveSelection("Amsterdam");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("Barcelona");
  await expect.element(input).toHaveSelection("");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(input).toHaveValue("Amsterdam");
});

test("doesn't complete a text again after Backspace", async () => {
  await userEvent.keyboard("si");
  await expect.element(input).toHaveValue("singapore");
  await expect.element(input).toHaveSelection("ngapore");
  await userEvent.keyboard("{Backspace}");
  await expect.element(input).toHaveValue("si");
  await expectActiveDescendant(getOption("Singapore"));
  await expect.element(input).toHaveSelection("");
  await userEvent.keyboard("{Backspace}{Backspace}");
  await expect.element(input).toHaveValue("");
  await userEvent.keyboard("n");
  await expect.element(input).toHaveValue("nairobi");
  await expectActiveDescendant(getOption("Nairobi"));
  await userEvent.keyboard("{Backspace}");
  await expect.element(input).toHaveValue("n");
});

test("replaces a text that Shift and the arrow keys selected", async () => {
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("option")).toHaveLength(12);
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.element(input).toHaveValue("Barcelona");
  await expectActiveDescendant(getOption("Barcelona"));
  for (const _ of "Barcelona") {
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
  }
  await expect.element(input).toHaveSelection("Barcelona");
  await userEvent.keyboard("m");
  await expect.element(input).toHaveValue("madrid");
  await expectActiveDescendant(getOption("Madrid"));
  await expect.element(input).toHaveSelection("adrid");
});

test("keeps the completed city after a click outside", async () => {
  await typeAndFilter("m", 6);
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("Mexico City");
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(input).toHaveValue("Mexico City");
  await expect.element(card.getByText("MEX")).toBeVisible();
});

test("goes back to the typed text when the pointer moves to an option", async () => {
  await userEvent.keyboard("m");
  await expect.element(input).toHaveValue("madrid");
  await getOption("Montreal").hover();
  await expect.element(input).toHaveValue("m");
});

test("completes a letter that a dead key composes", async () => {
  // A dead key starts a composition. The browser replaces the pending accent
  // with the composed letter before it sends compositionend.
  const element = input.element();
  element.dispatchEvent(
    new CompositionEvent("compositionstart", { bubbles: true }),
  );
  await input.fill("'");
  await expect.element(getOption("Amsterdam")).not.toBeInTheDocument();
  await input.fill("á");
  element.dispatchEvent(
    new CompositionEvent("compositionend", { bubbles: true, data: "á" }),
  );
  await expect.element(input).toHaveValue("ámsterdam");
  await expect.element(input).toHaveSelection("msterdam");
  await expectActiveDescendant(getOption("Amsterdam"));
});

test("finds an airport by its code and leaves the text alone", async () => {
  await typeAndFilter("hnd", 1);
  await expectActiveDescendant(getOption("Tokyo"));
  await expect.element(input).toHaveValue("hnd");
  await expect.element(card.getByText("No airport yet")).toBeVisible();
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Tokyo");
  await expect.element(card.getByText("Haneda")).toBeVisible();
});

test("shows the other airports after the chosen one", async () => {
  await typeAndFilter("lis", 1);
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Lisbon");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("option")).toHaveLength(12);
  await expect
    .element(page.getByRole("option").first())
    .toMatchTextContent("Lisbon");
});

test("swaps the airports", async () => {
  await typeAndFilter("tok", 1);
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Tokyo");
  await page.getByRole("button", { name: "Swap airports" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "From" }))
    .toHaveValue("Tokyo");
  await expect.element(input).toHaveValue("Lisbon");
});

test("tells when no airport matches", async () => {
  await userEvent.keyboard("zzz");
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("status").last())
    .toHaveTextContent("No airports found");
  await expect
    .element(page.getByRole("dialog", { name: "To airports" }))
    .toMatchTextContent("No airports found");
});
