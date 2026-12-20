import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  clickRepeatedly,
  getShownDigits,
} from "#app/test-utils/browser/rolling-number.ts";

test("rolls every digit when people click quickly", async () => {
  const number = page.getByCss("dd .ui-rolling-number");
  await expect.element(number).toHaveTextContent("$79.99");
  // Each click rolls the cents nine steps, and the next click comes before the
  // roll ends.
  const lines = await clickRepeatedly({
    button: page.getByRole("button", { name: "Increase quantity" }),
    number,
    clicks: 4,
    interval: 250,
  });
  await expect.element(number).toHaveTextContent("$399.95");
  expect(lines.remounts).toBe(0);
  expect(getShownDigits(number.element())).toBe("39995");
});

test("shows digits at once when changes outpace the rolls", async () => {
  const number = page.getByCss("dd .ui-rolling-number");
  // About 60 changes per second, nine steps each for the cents. Without the
  // digits shown at once, the strips would fall far behind and leave the
  // windows empty.
  const lines = await clickRepeatedly({
    button: page.getByRole("button", { name: "Increase quantity" }),
    number,
    clicks: 11,
    interval: 16,
  });
  await expect.element(number).toHaveTextContent("$959.88");
  expect(lines.remounts).toBeGreaterThan(0);
  // The strip has 70 lines, and the window shows the line at the top and the
  // next one while it rolls.
  expect(lines.min).toBeGreaterThanOrEqual(0);
  expect(lines.max).toBeLessThanOrEqual(69);
  expect(getShownDigits(number.element())).toBe("95988");
});

test("keeps the focus on a quantity button at its limit", async () => {
  // A button that becomes natively disabled loses the focus of its press.
  const increase = page.getByRole("button", { name: "Increase quantity" });
  const decrease = page.getByRole("button", { name: "Decrease quantity" });
  increase.element().focus();
  await userEvent.keyboard("{Enter}");
  decrease.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("textbox", { name: "Quantity" }))
    .toHaveValue("1");
  await expect.element(decrease).toHaveAttribute("aria-disabled", "true");
  await expect.element(decrease).toHaveFocus();
  for (let quantity = 1; quantity < 12; quantity++) {
    increase.element().focus();
    await userEvent.keyboard("{Enter}");
  }
  await expect
    .element(page.getByRole("textbox", { name: "Quantity" }))
    .toHaveValue("12");
  await expect.element(increase).toHaveAttribute("aria-disabled", "true");
  await expect.element(increase).toHaveFocus();
});

const egpFormat = new Intl.NumberFormat("ar-EG", {
  style: "currency",
  currency: "EGP",
});

/**
 * Formats an amount in Egyptian pounds as text queries read it. Queries turn
 * the no-break space before the currency into a space.
 */
function egp(value: number) {
  return egpFormat.format(value).replace(/\s/g, " ");
}

test("updates the total with the quantity buttons", async () => {
  await expect.element(page.getByText("$79.99")).toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Decrease quantity" }))
    .toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Quantity" }))
    .toHaveValue("2");
  await expect.element(page.getByText("$159.98")).toBeInTheDocument();
  await page.getByRole("button", { name: "Decrease quantity" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Quantity" }))
    .toHaveValue("1");
  await expect.element(page.getByText("$79.99")).toBeInTheDocument();
});

test("keeps a quantity button at its limit focusable", async () => {
  const increase = page.getByRole("button", { name: "Increase quantity" });
  const decrease = page.getByRole("button", { name: "Decrease quantity" });
  // A native disabled button would lose the focus of the press.
  await expect.element(decrease).toHaveAttribute("aria-disabled", "true");
  await expect.element(decrease).not.toHaveAttribute("disabled");
  for (let quantity = 1; quantity < 12; quantity++) {
    await increase.click();
  }
  await expect
    .element(page.getByRole("textbox", { name: "Quantity" }))
    .toHaveValue("12");
  await expect.element(increase).toHaveAttribute("aria-disabled", "true");
  await expect.element(increase).not.toHaveAttribute("disabled");
});

test("updates the total as people type a quantity", async () => {
  const quantity = page.getByRole("textbox", { name: "Quantity" });
  // The field can be empty for a moment, and the total keeps the last quantity.
  await userEvent.type(quantity, "{Backspace}");
  await expect.element(quantity).toHaveValue("");
  await expect.element(page.getByText("$79.99")).toBeInTheDocument();
  await userEvent.keyboard("3");
  await expect.element(page.getByText("$239.97")).toBeInTheDocument();
  // A quantity above the limit leaves the total at the last valid quantity, and
  // the field shows that quantity when it loses focus.
  await userEvent.keyboard("0");
  await expect.element(quantity).toHaveValue("30");
  await expect.element(page.getByText("$239.97")).toBeInTheDocument();
  quantity.element().blur();
  await expect.element(quantity).toHaveValue("3");
});

test("shows the bag in Arabic", async () => {
  await page.getByRole("radio", { name: "العربية" }).click();
  await expect
    .element(page.getByRole("radio", { name: "العربية" }))
    .toBeChecked();
  await expect.element(page.getByText("سلة التسوق")).toBeInTheDocument();
  await expect
    .element(page.getByRole("textbox", { name: "الكمية" }))
    .toHaveValue("١");
  await expect.element(page.getByText(egp(1249.5))).toBeInTheDocument();
  await page.getByRole("button", { name: "زيادة الكمية" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "الكمية" }))
    .toHaveValue("٢");
  await expect.element(page.getByText(egp(2499))).toBeInTheDocument();
  // Arabic-Indic digits typed in the field set the quantity too.
  await userEvent.type(
    page.getByRole("textbox", { name: "الكمية" }),
    "{Backspace}٣",
  );
  await expect.element(page.getByText(egp(3748.5))).toBeInTheDocument();
});
