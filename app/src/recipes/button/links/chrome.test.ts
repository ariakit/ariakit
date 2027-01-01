import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the link role and the address", async () => {
  const dashboard = page.getByRole("link", { name: "Open dashboard" });
  const reference = page.getByRole("link", { name: "API reference" });
  const examples = page.getByRole("link", { name: "All examples" });
  const previous = page.getByRole("link", { name: "Previous API keys" });
  const next = page.getByRole("link", { name: "Next Rate limits" });
  await expect.element(dashboard).toHaveAttribute("href", "#dashboard");
  await expect.element(reference).toHaveAttribute("href", "#api-reference");
  await expect.element(examples).toHaveAttribute("href", "#examples");
  await expect.element(previous).toHaveAttribute("href", "#api-keys");
  await expect.element(next).toHaveAttribute("href", "#rate-limits");
  await expect.element(page.getByRole("button")).toHaveLength(0);
});
