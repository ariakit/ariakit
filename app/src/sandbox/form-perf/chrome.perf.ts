import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const participantCount = 100;
const permissionCount = 200;
const typedText = "Ada Lovelace Byron K";
const focusedFieldNumber = 10;
const visitedParticipantCount = 10;
const addedParticipantCount = 5;
const toggledPermissionCount = 10;

function getField(page: Page, label: string) {
  return page.getByRole("textbox", { name: label, exact: true });
}

function getPermission(page: Page, number: number) {
  return page.getByRole("checkbox", {
    name: `Permission ${number}`,
    exact: true,
  });
}

async function setupPermissions(page: Page) {
  await page.getByRole("button", { name: "Edit permissions" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(permissionCount);
}

async function togglePermissions(page: Page) {
  for (let number = 1; number <= toggledPermissionCount; number++) {
    await getPermission(page, number).click();
  }
}

async function verifyToggledPermissions(page: Page) {
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(
    toggledPermissionCount,
  );
}

async function setupParticipants(page: Page) {
  await page.getByRole("button", { name: "Edit participants" }).click();
  // The label names the field after the form items are published.
  await expect(getField(page, `Email ${participantCount}`)).toBeVisible();
}

async function setupFocusedField(page: Page) {
  await setupParticipants(page);
  await getField(page, `Name ${focusedFieldNumber}`).focus();
}

async function typeInField(page: Page) {
  await page.keyboard.type(typedText);
}

async function verifyTypedText(page: Page) {
  await expect(getField(page, `Name ${focusedFieldNumber}`)).toHaveValue(
    typedText,
  );
}

async function leaveFields(page: Page) {
  // Each participant has a name and an email.
  for (let i = 0; i < visitedParticipantCount * 2; i++) {
    await page.keyboard.press("Tab");
  }
}

async function verifyLeftFields(page: Page) {
  const nextNumber = focusedFieldNumber + visitedParticipantCount;
  await expect(getField(page, `Name ${nextNumber}`)).toBeFocused();
  await expect(getField(page, `Name ${nextNumber - 1}`)).toHaveAttribute(
    "aria-invalid",
    "true",
  );
}

async function addParticipants(page: Page) {
  const push = page.getByRole("button", { name: "Add participant" });
  for (let i = 1; i <= addedParticipantCount; i++) {
    await push.click();
    await expect(getField(page, `Name ${participantCount + i}`)).toBeFocused();
  }
}

// Each validation sets one error for each empty field, and every field reads
// its own state from the form. This work grows quadratically when a change to a
// field reaches the others.
withFramework(import.meta.dirname, async ({ test }) => {
  test("type in a field", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(typeInField, {
      setup: setupFocusedField,
      verify: verifyTypedText,
    });
  });

  test("leave fields", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(leaveFields, {
      setup: setupFocusedField,
      verify: verifyLeftFields,
    });
  });

  test("add participants", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(addParticipants, { setup: setupParticipants });
  });

  // Checkboxes with the same name share an array value.
  test("toggle permissions", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(togglePermissions, {
      setup: setupPermissions,
      verify: verifyToggledPermissions,
    });
  });
});
