import { blur, click, q, type } from "@ariakit/test";
import { expect, test } from "vitest";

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
  expect(q.text("$79.99")).toBeInTheDocument();
  expect(q.button("Decrease quantity")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await click(q.button("Increase quantity"));
  expect(q.textbox("Quantity")).toHaveValue("2");
  expect(q.text("$159.98")).toBeInTheDocument();
  await click(q.button("Decrease quantity"));
  expect(q.textbox("Quantity")).toHaveValue("1");
  expect(q.text("$79.99")).toBeInTheDocument();
});

test("keeps a quantity button at its limit focusable", async () => {
  const increase = q.button("Increase quantity");
  const decrease = q.button("Decrease quantity");
  // A native disabled button would lose the focus of the press.
  expect(decrease).toHaveAttribute("aria-disabled", "true");
  expect(decrease).not.toBeDisabled();
  for (let quantity = 1; quantity < 12; quantity++) {
    await click(increase);
  }
  expect(q.textbox("Quantity")).toHaveValue("12");
  expect(increase).toHaveAttribute("aria-disabled", "true");
  expect(increase).not.toBeDisabled();
});

test("updates the total as people type a quantity", async () => {
  const quantity = q.textbox("Quantity");
  // The field can be empty for a moment, and the total keeps the last quantity.
  await type("\b", quantity);
  expect(quantity).toHaveValue("");
  expect(q.text("$79.99")).toBeInTheDocument();
  await type("3");
  expect(q.text("$239.97")).toBeInTheDocument();
  // A quantity above the limit leaves the total at the last valid quantity, and
  // the field shows that quantity when it loses focus.
  await type("0");
  expect(quantity).toHaveValue("30");
  expect(q.text("$239.97")).toBeInTheDocument();
  await blur(quantity);
  expect(quantity).toHaveValue("3");
});

test("shows the bag in Arabic", async () => {
  await click(q.radio("العربية"));
  expect(q.radio("العربية")).toBeChecked();
  expect(q.text("سلة التسوق")).toBeInTheDocument();
  expect(q.textbox("الكمية")).toHaveValue("١");
  expect(q.text(egp(1249.5))).toBeInTheDocument();
  await click(q.button("زيادة الكمية"));
  expect(q.textbox("الكمية")).toHaveValue("٢");
  expect(q.text(egp(2499))).toBeInTheDocument();
  // Arabic-Indic digits typed in the field set the quantity too.
  await type("\b٣", q.textbox("الكمية"));
  expect(q.text(egp(3748.5))).toBeInTheDocument();
});
