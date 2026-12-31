import { getDocument, chain, setProperty } from "@ariakit/utils";
import {
  addAncestorsToWalkTreeSnapshot,
  addToWalkTreeSnapshot,
  getSnapshotAncestorPropertyName,
  getSnapshotPropertyName,
} from "./__walk-tree-snapshot.ts";

type Elements = Array<Element | null>;

// We don't need to walk through certain tags.
const ignoreTags = ["SCRIPT", "STYLE"];

/**
 * Returns whether the element is inside an element of the snapshot.
 */
function isInsideSnapshot(
  element: Element | null,
  body: HTMLElement,
  propertyName: keyof Element,
) {
  while (element && element !== body) {
    if (element[propertyName]) return true;
    element = element.parentElement;
  }

  return false;
}

/**
 * Returns the given elements and their ancestors. An element contains one of
 * the given elements only when it's in the set, so the walk doesn't need to
 * compare each element of the page with each of them.
 */
function getInclusiveAncestors(elements: Elements) {
  const ancestors = new Set<Element>();
  for (let element of elements) {
    while (element && !ancestors.has(element)) {
      ancestors.add(element);
      element = element.parentElement;
    }
  }

  return ancestors;
}

export function walkTreeOutside(
  id: string,
  elements: Elements,
  callback: (element: Element, originalElement: Element) => void,
  ancestorCallback?: (element: Element, originalElement: Element) => void,
) {
  const snapshotName = getSnapshotPropertyName(id);
  const snapshotAncestorName = getSnapshotAncestorPropertyName(id);
  const inclusiveAncestors = getInclusiveAncestors(elements);
  for (let element of elements) {
    if (!element?.isConnected) continue;
    // If the element has already an ancestor element in the list, we skip it.
    const hasAncestorAlready = elements.some((maybeAncestor) => {
      if (!maybeAncestor) return false;
      if (maybeAncestor === element) return false;
      return maybeAncestor.contains(element);
    });

    const doc = getDocument(element);
    const originalElement = element;
    const hasSnapshot = !!doc.body[snapshotName];

    const walkChildren = (parent: Element | ShadowRoot) => {
      const parentInSnapshot =
        !hasSnapshot ||
        ("tagName" in parent &&
          isInsideSnapshot(parent, doc.body, snapshotName));
      for (const child of parent.children) {
        if (inclusiveAncestors.has(child)) continue;
        // The body has the property too, but only to tell that there's a
        // snapshot. The walk reaches it from an element next to the body.
        const inSnapshot =
          parentInSnapshot || (child !== doc.body && !!child[snapshotName]);
        if (inSnapshot && !ignoreTags.includes(child.tagName)) {
          callback(child, originalElement);
          continue;
        }

        // The dialog was inside a former ancestor when the snapshot was taken,
        // and it isn't there anymore, such as after it moved to a portal. The
        // snapshot has the children of a former ancestor that were in the page
        // when it was taken, and not the ancestor itself. The elements that the
        // page added to it later must stay out of the walk, so the walk goes
        // through its children like it did when the dialog was there.
        // https://github.com/ariakit/ariakit/issues/7774
        if (!child[snapshotAncestorName]) continue;
        ancestorCallback?.(child, originalElement);
        walkChildren(child);
      }
    };

    // Loops through the parent elements and then through each of their
    // children.
    while (element.parentElement && element !== doc.body) {
      ancestorCallback?.(element.parentElement, originalElement);
      if (!hasAncestorAlready) {
        walkChildren(element.parentElement);
      }
      element = element.parentElement;
    }

    // Solid portals insert their children directly in a shadow root, which has
    // children but isn't a parentElement. Include those siblings too.
    const root = element.parentNode;
    if (!hasAncestorAlready && root && "host" in root) {
      walkChildren(root as ShadowRoot);
    }
  }
}

export function createWalkTreeSnapshot(id: string, elements: Elements) {
  const { body } = getDocument(elements[0]);
  const snapshotElements: Element[] = [];
  const ancestors: Element[] = [];

  walkTreeOutside(
    id,
    elements,
    (element) => {
      snapshotElements.push(element);
    },
    (ancestor) => {
      ancestors.push(ancestor);
    },
  );

  return chain(
    setProperty(body, getSnapshotPropertyName(id), true),
    addToWalkTreeSnapshot(id, snapshotElements),
    addAncestorsToWalkTreeSnapshot(id, ancestors),
  );
}
