import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("keeps the size of the list when the people load", async () => {
  const region = page.getByRole("region", { name: "Team" });
  const status = page.getByRole("status");
  await expect.element(status).toHaveTextContent("Loading team");
  // Screen readers can skip what changes inside a busy region.
  await expect.element(region).toHaveAttribute("aria-busy", "true");
  await expect.element(region.getByRole("status")).not.toBeInTheDocument();
  const { height } = getBox(region);
  await expect.element(status).toHaveTextContent("Team loaded");
  await expect.element(region.getByText("Maya Chen")).toBeVisible();
  await expect.poll(() => getBox(region).height).toBeCloseTo(height, 0);
  const button = page.getByRole("button", { name: "Reload" });
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(status).toHaveTextContent("Loading team");
  await expect.element(status).toHaveTextContent("Team loaded");
  await expect.element(button).toHaveFocus();
});
