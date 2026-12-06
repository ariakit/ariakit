import type { Page } from "@playwright/test";

// Playwright computes accessible names in the page instead of reading the
// browser tree, so it resolves `aria-labelledby` across the `inert` boundary
// that Chromium rejects, and it reports an `inert` element as visible. Only the
// browser tree shows what a screen reader receives. Chromium only, so use these
// from a `test-chrome` file.
async function createTreeReader(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Accessibility.enable");
  return async () => {
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    return nodes;
  };
}

/**
 * Returns a function that reads the menu node from Chromium's own accessibility
 * tree, with its accessible name and the roles it owns.
 */
export async function createMenuAccessibilityReader(page: Page) {
  const readNodes = await createTreeReader(page);
  return async () => {
    const nodes = await readNodes();
    const menu = nodes.find(
      (node) => node.role?.value === "menu" && !node.ignored,
    );
    // Returning null instead of throwing keeps `expect.poll` retrying, since it
    // evaluates the value function outside of its own try/catch.
    if (!menu) return null;
    const nodeById = new Map(nodes.map((node) => [node.nodeId, node]));
    const children =
      menu.childIds?.flatMap((id) => nodeById.get(id) ?? []) ?? [];
    return {
      name: menu.name?.value,
      childRoles: children
        .filter((child) => !child.ignored)
        .map((child) => child.role?.value),
    };
  };
}

/**
 * Returns a function that tells whether the fallback dismiss button is exposed
 * to assistive technology. It renders next to the dialog rather than inside it,
 * so the modal context has to keep it out of the `inert` subtree. An `inert`
 * element stays in the DOM and stays visible to Playwright, but drops out of
 * the browser tree, so only this read tells the two apart.
 *
 * It matches on the accessible name, which a default `DialogDismiss` also
 * carries, so use it in fixtures that render at most one of the two.
 */
export async function createDismissAccessibilityReader(page: Page) {
  const readNodes = await createTreeReader(page);
  return async () => {
    const nodes = await readNodes();
    return nodes.some(
      (node) =>
        !node.ignored &&
        node.role?.value === "button" &&
        node.name?.value === "Dismiss popup",
    );
  };
}

/**
 * Returns a function that lists the role and the name of each node in
 * Chromium's own accessibility tree. The list follows the order that Chromium
 * returns, level by level, not the document order. Playwright computes roles in
 * the page and reports an `aside` inside an `article` as a complementary
 * landmark, which Chromium does not. Text that CSS generates shows up here as
 * `StaticText`, unless its alternative text is empty.
 */
export async function createAccessibilityNodesReader(page: Page) {
  const readNodes = await createTreeReader(page);
  return async () => {
    const nodes = await readNodes();
    return nodes
      .filter((node) => !node.ignored)
      .map((node) => ({
        role: String(node.role?.value ?? ""),
        name: String(node.name?.value ?? ""),
      }));
  };
}

/**
 * Returns a function that reads the roles and the text of the notes and the
 * complementary landmarks from Chromium's own accessibility tree. The text
 * leaves out the text that the tree ignores, such as in `aria-hidden` icons,
 * and keeps visually hidden text, which screen readers read.
 */
export async function createNoteAccessibilityReader(page: Page) {
  const readNodes = await createTreeReader(page);
  return async () => {
    const nodes = await readNodes();
    const nodeById = new Map(nodes.map((node) => [node.nodeId, node]));
    // An ignored node, such as a plain div, still passes its children on, while
    // text in an aria-hidden subtree is ignored itself.
    const getText = (node: (typeof nodes)[number]): string => {
      if (node.role?.value === "StaticText") {
        return node.ignored ? "" : (node.name?.value ?? "");
      }
      const children = node.childIds?.flatMap((id) => nodeById.get(id) ?? []);
      return children?.map(getText).join(" ") ?? "";
    };
    const roles = new Set(["note", "complementary"]);
    return nodes
      .filter((node) => !node.ignored && roles.has(`${node.role?.value}`))
      .map((node) => ({
        role: node.role?.value,
        text: getText(node).replace(/\s+/g, " ").trim(),
      }));
  };
}
