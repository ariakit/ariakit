import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

// Production Solid can share a reactive owner between nested components. Verify
// the callback order against the optimized runtime too.
withFramework(import.meta.dirname, async ({ test }) => {
  test("runs field callbacks before both layers of form callbacks", async ({
    page,
  }) => {
    const email = page.getByRole("textbox", { name: "Email" });
    await email.focus();
    const message = await email.evaluate(
      (input: HTMLInputElement) => input.validationMessage,
    );
    await page.keyboard.press("Tab");
    await expect(
      page.getByText(`${message} - Field 1 - Field 2 - Abstract Form - Form`),
    ).toBeVisible();
    await page.getByRole("textbox", { name: "Name" }).fill("Ada");
    await email.fill("ada@example.com");
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(
      page.getByText(
        "Field - Abstract Form 1 - Abstract Form 2 - Form 1 - Form 2",
      ),
    ).toHaveCount(2);
  });
});
