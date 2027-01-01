import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("keeps its place and the focus while it saves", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const save = page.getByRole("button", { name: "Save changes" });
  const saving = page.getByRole("button", { name: "Saving…" });
  const saved = page.getByRole("button", { name: "Saved" });
  const reset = page.getByRole("button", { name: "Reset" });
  const status = page.getByRole("status");
  await expect.element(save).toBeVisible();
  const saveBox = getBox(save).toJSON();
  const resetBox = getBox(reset).toJSON();

  await save.click();
  await expect.element(saving).toHaveAttribute("aria-disabled", "true");
  await expect.element(saving).toHaveFocus();
  await expect.element(status).toHaveTextContent("Saving your profile");
  expect(getBox(saving).toJSON()).toEqual(saveBox);
  expect(getBox(reset).toJSON()).toEqual(resetBox);

  await vi.advanceTimersByTimeAsync(1500);
  await expect.element(saved).not.toHaveAttribute("aria-disabled");
  await expect.element(saved).toHaveFocus();
  await expect.element(status).toHaveTextContent("Your profile is saved");
  expect(getBox(saved).toJSON()).toEqual(saveBox);
  expect(getBox(reset).toJSON()).toEqual(resetBox);

  await vi.advanceTimersByTimeAsync(2000);
  await expect.element(save).toBeVisible();
  await expect.element(status).toHaveTextContent("");
});
