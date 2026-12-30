import { expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

test("renders the content the first time it shows and then keeps it", async () => {
  const anchor = page.getByRole("button", { name: "Bold" });
  // Unlike the tooltip role, the text also matches a hidden element.
  const content = page.getByText("Makes the text bold");
  await expect.element(anchor).toBeVisible();
  await expect.element(content).not.toBeInTheDocument();

  await anchor.hover();
  await expect.element(content).toBeVisible();
  await userEvent.pointer({ coords: { x: 5, y: 5 } });
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
  await expect.element(content).not.toBeVisible();
  await expect.element(content).toBeInTheDocument();
});

test("a tooltip with an id describes its anchor before it shows", async () => {
  const anchor = page.getByRole("button", { name: "Save" });
  await expect
    .element(anchor)
    .toHaveAccessibleDescription("Saves a copy to your account");
});

test("a label tooltip names its anchor before it shows", async () => {
  // The label type is deprecated and logs a warning.
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  onTestFinished(() => warn.mockRestore());
  await page.getByRole("button", { name: "Show favorites" }).click();
  const anchor = page.getByRole("button", { name: "Add to favorites" });
  await expect.element(anchor).toHaveTextContent("★");
});

test("shows when the open prop of a tooltip that never showed changes", async () => {
  const content = page.getByText("Link copied");
  await expect.element(content).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect.element(content).toBeVisible();
});

test("renders a closed tooltip with alwaysVisible from the start", async () => {
  await expect.element(page.getByText("Zoom level: 100%")).toBeVisible();
});

test("renders a closed tooltip with hidden set to false from the start", async () => {
  await expect.element(page.getByText("Last sync: today")).toBeVisible();
});
