import { cdp } from "vitest/browser";

// Locators compute names and roles from the DOM. Only Chromium's accessibility
// tree shows which nodes and names it exposes across an inert boundary.
export async function getAccessibilityNodes() {
  const client = cdp();
  // Vitest renders the preview in an iframe. Without its id, Chromium returns
  // the accessibility tree of the test runner.
  const { frameTree } = await client.send("Page.getFrameTree");
  const preview = frameTree.childFrames?.find(
    ({ frame }) => frame.url === location.href,
  );
  if (!preview) throw new Error("Missing Vitest preview frame");
  const { nodes } = await client.send("Accessibility.getFullAXTree", {
    frameId: preview.frame.id,
  });
  return nodes
    .filter((node) => !node.ignored)
    .map((node) => ({
      id: node.nodeId,
      childIds: node.childIds ?? [],
      role: String(node.role?.value ?? ""),
      name: String(node.name?.value ?? ""),
    }));
}

/** The menu's accessible name and the roles it owns, in tree order. */
export async function getMenuAccessibility() {
  const nodes = await getAccessibilityNodes();
  const menu = nodes.find((node) => node.role === "menu");
  if (!menu) return null;
  const roles = new Map(nodes.map((node) => [node.id, node.role]));
  const childRoles = menu.childIds.flatMap((id) => roles.get(id) ?? []);
  return { name: menu.name, childRoles };
}

// A fallback dismiss button sits next to its dialog. It can stay visible while
// inert removes it from the accessibility tree.
export async function isDismissExposed() {
  const nodes = await getAccessibilityNodes();
  return nodes.some(
    (node) => node.role === "button" && node.name === "Dismiss popup",
  );
}
