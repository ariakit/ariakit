import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("hides an avatar without a label from assistive technology", async () => {
  const avatar = page.getByRole("article", { name: "Default" }).getByText("HK");
  await expect.element(avatar).toHaveAttribute("aria-hidden", "true");
  await expect.element(avatar).not.toHaveAttribute("role");
});

test("exposes a labelled avatar as one image", async () => {
  const avatar = page
    .getByRole("article", { name: "Labelled avatar" })
    .getByRole("img", { name: "Hana Kobayashi" });
  await expect.element(avatar).toHaveTextContent("HK");
  await expect.element(avatar).not.toHaveAttribute("aria-hidden");
});

test("keeps the link role of an avatar that renders a link", async () => {
  const link = page
    .getByRole("article", { name: "Link avatar" })
    .getByRole("link", { name: "Hana Kobayashi" });
  await expect.element(link).toHaveAttribute("href", "#hana");
  await expect.element(link).not.toHaveAttribute("aria-hidden");
});

test("gives a labelled group the group role", async () => {
  const group = page
    .getByRole("article", { name: "Group" })
    .getByRole("group", { name: "Project members" });
  await expect.element(group.getByRole("img")).toHaveLength(5);
  await expect
    .element(group.getByRole("img", { name: "3 more members" }))
    .toHaveTextContent("+3");
});

test("follows the photo source after a failure", async () => {
  const box = page.getByRole("article", { name: "Photo source" });
  const avatar = box.getByRole("img", { name: "Maya Rivera" });
  const working = box.getByRole("button", { name: "Working photo" });
  // The photo is decorative, so it has no role to query.
  const photo = avatar.getByCss("img");
  const fallback = avatar.getByText("MR");
  await expect.element(photo).toHaveLength(0);
  await expect.element(fallback).toBeVisible();
  await working.click();
  await expect.element(photo).toHaveProperty("complete", true);
  await expect.element(photo).not.toHaveProperty("naturalWidth", 0);
  await expect.element(photo).toHaveAttribute("data-loaded");
  await expect.element(fallback).not.toBeVisible();
  await expect.element(box.getByText("Loaded")).toBeVisible();
  // A new missing source fails after the image mounts, so the error event
  // removes the photo.
  await working.click();
  await expect.element(photo).toHaveLength(0);
  await expect.element(fallback).toBeVisible();
  await expect.element(box.getByText("Not loaded")).toBeVisible();
});

test("follows the photo source set after a failure", async () => {
  const box = page.getByRole("article", { name: "Photo source set" });
  const avatar = box.getByRole("img", { name: "Owen Walsh" });
  // The photo is decorative, so it has no role to query.
  const photo = avatar.getByCss("img");
  await expect.element(photo).toHaveLength(0);
  await box.getByRole("button", { name: "Working photo set" }).click();
  await expect.element(photo).toHaveProperty("complete", true);
  await expect.element(photo).not.toHaveProperty("naturalWidth", 0);
});
