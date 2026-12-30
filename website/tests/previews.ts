import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { PAGE_SOLID_REGEX } from "../build-pages/const.js";
import { getPageEntryFiles } from "../build-pages/get-page-entry-files.js";
import { getPageName } from "../build-pages/get-page-name.js";

const examples = resolve(import.meta.dirname, "../../examples");

for (const file of getPageEntryFiles(examples, PAGE_SOLID_REGEX)) {
  const name = getPageName(file);
  test(`mounts the ${name} preview without browser errors`, async ({
    page,
  }) => {
    const issues: string[] = [];
    page.on("pageerror", (error) => issues.push(error.message));
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) {
        issues.push(message.text());
      }
    });
    // The production build requests Vercel Analytics even on the local server.
    await page.route("/_vercel/insights/script.js", (route) =>
      route.fulfill({ contentType: "application/javascript", body: "" }),
    );
    const response = await page.goto(`/previews/${name}`);
    expect(response?.status()).toBe(200);
    const preview = page.locator("[data-preview-render-target] > div");
    const content = preview.locator(":scope > :not(style, script)").first();
    await expect(content).toBeAttached();
    await expect(content).not.toHaveText("Loading...");
    expect(issues).toEqual([]);
  });
}

test("links the React playground to a standalone Solid example", async ({
  page,
}) => {
  await page.goto("/components/disclosure");
  await page
    .getByRole("link", { name: "View Solid 2 example" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/examples\/disclosure__solid$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Disclosure (Solid 2)",
  );
  await expect(
    page.getByRole("link", { name: "Solid 2", exact: true }),
  ).toHaveAttribute("href", "/tags/solid-2");
  await expect(page.locator('main pre a[href^="/reference/"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit example" })).toHaveCount(
    0,
  );
});

test("scopes inline Solid dialog styles to the portal", async ({ page }) => {
  await page.goto("/examples/dialog__solid");
  await page.getByRole("button", { name: "Show modal" }).click();
  await expect(page.getByRole("dialog", { name: "Success" })).toHaveCSS(
    "position",
    "fixed",
  );
});

for (const pageName of ["separator", "separator__solid"]) {
  test(`renders and styles the ${pageName} preview`, async ({ page }) => {
    await page.goto(`/previews/${pageName}`);
    const separator = page.getByRole("separator");
    await expect(separator).toHaveAttribute("aria-orientation", "horizontal");
    await expect(separator).toHaveCSS("border-top-width", "1px");
  });
}

test("the Solid disclosure preview responds to clicks", async ({ page }) => {
  await page.goto("/previews/disclosure__solid");
  const disclosure = page.getByRole("button", { name: "What are vegetables?" });
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  await disclosure.click();
  await expect(disclosure).toHaveAttribute("aria-expanded", "true");
});

for (const pageName of ["collection", "collection__solid"]) {
  test(`registers items in the ${pageName} preview`, async ({ page }) => {
    await page.goto(`/previews/${pageName}`);
    await expect(page.getByText("Items count: 3")).toBeVisible();
  });
}

test("the Solid checkbox button updates its accessible name and state", async ({
  page,
}) => {
  await page.goto("/previews/checkbox-as-button__solid");
  const checkbox = page.getByRole("checkbox");
  await expect(checkbox).toHaveAccessibleName("Unchecked");
  await checkbox.press("Space");
  await expect(checkbox).toBeChecked();
  await expect(checkbox).toHaveAccessibleName("Checked");
});

test("the Solid custom checkbox keeps a native control", async ({ page }) => {
  await page.goto("/previews/checkbox-custom__solid");
  const checkbox = page.getByRole("checkbox", { name: "Ariakit" });
  await expect(checkbox).toBeChecked();
  await page.getByText("Ariakit", { exact: true }).click();
  await expect(checkbox).not.toBeChecked();
  await expect(page.locator("label.checkbox")).toHaveAttribute(
    "data-checked",
    "false",
  );
});

test("switching tabs updates the Solid picker and its search field", async ({
  page,
}) => {
  await page.goto("/previews/select-combobox-tab__solid");
  const picker = page.getByRole("combobox", {
    name: "Select with Combobox and Tab",
  });
  const icon = picker.locator("svg").first();
  await picker.click();
  const branch = await icon.innerHTML();
  await expect(
    page.getByPlaceholder("Find or create a branch..."),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Tags" }).click();
  await expect(page.getByPlaceholder("Find a tag...")).toBeVisible();
  expect(await icon.innerHTML()).not.toBe(branch);
});

test("the Motion dialog exits and can be opened again", async ({ page }) => {
  await page.goto("/previews/dialog-framer-motion__solid");
  const trigger = page.getByRole("button", { name: "Show modal" });
  const dialog = page.getByRole("dialog", { name: "Success" });
  await trigger.click();
  await expect(dialog).toHaveCSS("opacity", "1");
  await expect(page.locator(".backdrop")).toHaveCSS("opacity", "1");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.locator(".dialog")).toHaveCount(0);
  await trigger.click();
  await expect(dialog).toBeVisible();
});

test("the Solid dialog wrapper exposes state and returns focus", async ({
  page,
}) => {
  await page.goto("/previews/dialog-radix__solid");
  const trigger = page.getByRole("button", { name: "Edit profile" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Edit profile" });
  await expect(dialog).toHaveAttribute("data-state", "open");
  await expect(page.locator(".DialogOverlay")).toHaveAttribute(
    "data-state",
    "open",
  );
  await dialog.getByLabel("Name", { exact: true }).fill("Jo");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("the route controls the Solid post dialog on Escape and submit", async ({
  page,
}) => {
  await page.goto("/previews/dialog-react-router__solid");
  const post = page.getByRole("link", { name: "Post" });
  const input = page.getByRole("textbox", { name: "Post" });
  await post.click();
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(input).toBeHidden();
  await post.click();
  await input.fill("A new post");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(input).toBeHidden();
});

test("a notification remains interactive outside the Solid modal", async ({
  page,
}) => {
  await page.goto("/previews/dialog-react-toastify__solid");
  await page.getByRole("button", { name: "Show modal" }).click();
  const dialog = page.getByRole("dialog", { name: "Notification" });
  await dialog.getByRole("button", { name: "Say Hello" }).click();
  const toast = page.locator(".Toastify").getByRole("alert");
  await expect(toast).toHaveText("Hello!");
  await page
    .locator(".Toastify")
    .getByRole("button", { name: /close/i })
    .click();
  await expect(toast).toBeHidden();
  await expect(dialog).toBeVisible();
});

test("routed Solid tabs select a new panel only on activation", async ({
  page,
}) => {
  await page.goto("/previews/tab-react-router__solid");
  await page.getByRole("tab", { name: "Vegetables" }).click();
  const panel = page.getByRole("tabpanel");
  await expect(panel).toContainText("Carrot");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Meat" })).toBeFocused();
  await expect(panel).toContainText("Carrot");
  await page.keyboard.press("Enter");
  await expect(panel).toContainText("Beef");
});
