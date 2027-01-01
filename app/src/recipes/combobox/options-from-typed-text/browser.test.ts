import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const start = page.getByRole("combobox", { name: "Start" });
const end = page.getByRole("combobox", { name: "End" });

function getOptions() {
  return page
    .getByRole("option")
    .elements()
    .map((element) => element.textContent);
}

test("offers the times that a text can mean", async () => {
  await start.click();
  await userEvent.keyboard("930");
  await expect.poll(getOptions).toEqual(["9:30 AM", "9:30 PM"]);
  await userEvent.keyboard("p");
  await expect.poll(getOptions).toEqual(["9:30 PM"]);
  await start.fill("2");
  // A meeting at 2 is more likely in the afternoon than at night.
  await expect.poll(() => getOptions()[0]).toBe("2:00 PM");
  await start.fill("17");
  await expect
    .poll(getOptions)
    .toEqual(["5:00 PM", "5:15 PM", "5:30 PM", "5:45 PM"]);
  // AM and PM are only for the hours from 1 to 12.
  for (const [valid, invalid] of [
    ["13", "13am"],
    ["0", "0pm"],
  ] as const) {
    await start.fill(valid);
    await expect.element(page.getByRole("option")).toHaveLength(4);
    await start.fill(invalid);
    await expect.element(page.getByRole("option")).not.toBeInTheDocument();
  }
  await start.fill("12am");
  await expect.poll(() => getOptions()[0]).toBe("12:00 AM");
});

test("takes the time that a person picks after typing", async () => {
  await start.click();
  await userEvent.keyboard("9");
  await page.getByRole("option", { name: "9:00 PM" }).click();
  await expect.element(start).toHaveValue("9:00 PM");
  await expect.element(end).toHaveValue("10:00 PM");
  // The Tab key takes the option that the arrow keys reached.
  await start.click();
  await userEvent.keyboard("8{ArrowDown}{ArrowDown}");
  await userEvent.tab();
  await expect.element(start).toHaveValue("8:30 AM");
  await expect.element(end).toHaveFocus();
});

test("offers no start time that ends the meeting on the next day", async () => {
  await start.click();
  await userEvent.keyboard("10p");
  await expect
    .poll(getOptions)
    .toEqual(["10:00 PM", "10:15 PM", "10:30 PM", "10:45 PM"]);
  await start.fill("1130p");
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
  await userEvent.tab();
  await expect.element(start).toHaveValue("2:00 PM");
});

test("keeps the length of the meeting when it moves", async () => {
  await start.click();
  await userEvent.keyboard("1015{Enter}");
  await expect.element(start).toHaveValue("10:15 AM");
  await expect.element(end).toHaveValue("11:15 AM");
  await expect
    .element(page.getByRole("img"))
    .toHaveAccessibleName("Portfolio review, 10:15 AM to 11:15 AM");
});

test("shows the length of the meeting for each end time", async () => {
  await end.click();
  await page.getByRole("option", { name: "4:30 PM 2 h 30 min" }).click();
  await expect.element(end).toHaveValue("4:30 PM");
  await expect.element(page.getByText("Thursday, 2 h 30 min")).toBeVisible();
  await end.fill("1pm");
  // The meeting can't end before it starts, so there is nothing to choose.
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
  await userEvent.tab();
  await expect.element(end).toHaveValue("4:30 PM");
});

test("takes a typed time when the focus leaves the field", async () => {
  await start.click();
  await userEvent.keyboard("16:20");
  await userEvent.tab();
  await expect.element(start).toHaveValue("4:20 PM");
  await start.click();
  await userEvent.keyboard("soon");
  await page.getByText("Portfolio review").first().click();
  await expect.element(start).toHaveValue("4:20 PM");
  await expect.element(start).toHaveAttribute("aria-expanded", "false");
});
