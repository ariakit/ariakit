import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { center, movePointer } from "#app/test-utils/browser/pointer.ts";

// The default hide timeout. Nothing shows a pending hide.
const hideTimeout = 500;

function shadowExample(name: "profile" | "team") {
  const host = page.getByCss(`[data-shadow-host="${name}"]`);
  return {
    content: host.getByCss("[data-shadow-container]"),
    portal: host.getByCss("[data-shadow-portal]"),
    // The document only sees focus on the host. Read the focused control from
    // the shadow root itself.
    activeElement: () => host.element().shadowRoot?.activeElement,
  };
}

// Moves the mouse to the bottom-right corner of the page, away from the anchors
// and the hovercards.
async function moveAway(from: Locator) {
  const corner = { x: window.innerWidth - 10, y: window.innerHeight - 10 };
  await movePointer(center(from), corner, 10);
}

async function openHovercard(anchor: Locator, card: Locator) {
  anchor.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await anchor.hover();
  await expect.element(card).toHaveAttribute("data-open");
}

// https://github.com/ariakit/ariakit/issues/8366
test("keep the hovercard in a shadow root open on mouse leave while focus is inside it", async () => {
  const { content, activeElement } = shadowExample("profile");
  const card = content.getByRole("dialog", { name: "Profile" });
  await openHovercard(content.getByRole("link", { name: "Profile" }), card);
  const button = content.getByRole("button", { name: "Follow" });
  await button.click();
  await expect.poll(activeElement).toBe(button.element());
  await expect.element(card).toHaveAttribute("data-open");

  await moveAway(button);
  // Wait past the hide timeout to see that no hide runs.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout + 100));

  await expect.element(card).toHaveAttribute("data-open");
  await expect.poll(activeElement).toBe(button.element());
});

// https://github.com/ariakit/ariakit/issues/8366
test("keep a nested hovercard in a shadow root open on mouse leave while focus is inside it", async () => {
  const { content, portal, activeElement } = shadowExample("team");
  const team = content.getByRole("dialog", { name: "Team" });
  const member = portal.getByRole("dialog", { name: "Member" });
  await openHovercard(content.getByRole("link", { name: "Team" }), team);
  await openHovercard(content.getByRole("link", { name: "Member" }), member);
  const button = portal.getByRole("button", { name: "Message" });
  await button.click();
  await expect.poll(activeElement).toBe(button.element());
  await expect.element(team).toHaveAttribute("data-open");
  await expect.element(member).toHaveAttribute("data-open");

  await moveAway(button);
  // Wait past the hide timeout to see that no hide runs.
  await new Promise((resolve) => setTimeout(resolve, hideTimeout + 100));

  await expect.element(team).toHaveAttribute("data-open");
  await expect.element(member).toHaveAttribute("data-open");
  await expect.poll(activeElement).toBe(button.element());
});

// https://github.com/ariakit/ariakit/issues/8366
test("hide the hovercard in a shadow root on mouse leave without focus inside it", async () => {
  const { content } = shadowExample("profile");
  const card = content.getByRole("dialog", { name: "Profile" });
  await openHovercard(content.getByRole("link", { name: "Profile" }), card);
  const button = content.getByRole("button", { name: "Follow" });
  await button.hover();

  await moveAway(button);

  await expect.element(card).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8366
test("hide the nested hovercards in a shadow root on mouse leave without focus inside them", async () => {
  const { content, portal } = shadowExample("team");
  const team = content.getByRole("dialog", { name: "Team" });
  const member = portal.getByRole("dialog", { name: "Member" });
  await openHovercard(content.getByRole("link", { name: "Team" }), team);
  await openHovercard(content.getByRole("link", { name: "Member" }), member);
  const button = portal.getByRole("button", { name: "Message" });
  await button.hover();

  await moveAway(button);

  await expect.element(member).not.toBeInTheDocument();
  await expect.element(team).not.toBeInTheDocument();
});
