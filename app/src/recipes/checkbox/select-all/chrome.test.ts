import { expect, test } from "vitest";
import { page } from "vitest/browser";

const events = ["Comments", "Mentions", "Tasks", "Releases"];

function getCheckbox(event: string, channel: string) {
  // A name that is a string also matches a longer name.
  return page.getByRole("checkbox", { name: `${event} ${channel}` });
}

test("checks and clears all events of one channel", async () => {
  const all = getCheckbox("All events", "Push");
  await expect.element(all).toBePartiallyChecked();
  await expect.element(getCheckbox("Mentions", "Push")).toBeChecked();
  await expect.element(getCheckbox("Comments", "Push")).not.toBeChecked();
  await all.click();
  await expect.element(all).toBeChecked();
  for (const event of events) {
    await expect.element(getCheckbox(event, "Push")).toBeChecked();
  }
  await all.click();
  await expect.element(all).not.toBeChecked();
  await expect.element(all).not.toBePartiallyChecked();
  for (const event of events) {
    await expect.element(getCheckbox(event, "Push")).not.toBeChecked();
    await expect.element(getCheckbox(event, "Email")).toBeChecked();
  }
});

test("follows the state of the events", async () => {
  const all = getCheckbox("All events", "Email");
  await expect.element(all).toBeChecked();
  await getCheckbox("Tasks", "Email").click();
  await expect.element(all).toBePartiallyChecked();
  await getCheckbox("Tasks", "Email").click();
  await expect.element(all).toBeChecked();
  await expect.element(all).not.toBePartiallyChecked();
});

test("lists the events in aria-controls", async () => {
  for (const channel of ["Email", "Push"]) {
    const ids = events.map((event) => getCheckbox(event, channel).element().id);
    await expect
      .element(getCheckbox("All events", channel))
      .toHaveAttribute("aria-controls", ids.join(" "));
  }
});

test("checks an event with a click next to its box", async () => {
  const checkbox = getCheckbox("Releases", "Push");
  const cell = page.elementLocator(checkbox.element().closest("td")!);
  await cell.click({ position: { x: 4, y: 4 } });
  await expect.element(checkbox).toBeChecked();
});
