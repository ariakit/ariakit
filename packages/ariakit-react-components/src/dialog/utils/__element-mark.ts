type MarkedElement = Element & Record<string, true | undefined>;

interface MarkOwners {
  // How many callers marked each element.
  counts: Map<Element, number>;
  // The elements that already had the mark, such as from another copy of this
  // module.
  markedBefore: Set<Element>;
}

// The marks are properties that other copies of this module on the page can
// read and write too, also older ones, so the counts can't be in them. A mark
// is here only while an element has it, because each dialog has its own marks.
const ownersByName = new Map<string, MarkOwners>();

function getOwners(name: string) {
  let owners = ownersByName.get(name);
  if (!owners) {
    owners = { counts: new Map(), markedBefore: new Set() };
    ownersByName.set(name, owners);
  }
  return owners;
}

/**
 * Adds a mark to the element, which keeps it until each caller removes it. A
 * walk marks every element outside the dialog, which can be thousands, so this
 * doesn't create objects or functions for each element.
 */
export function addElementMark(element: Element, name: string) {
  const markedElement = element as MarkedElement;
  const { counts, markedBefore } = getOwners(name);
  const count = counts.get(element) ?? 0;
  if (!count && markedElement[name]) {
    markedBefore.add(element);
  }
  counts.set(element, count + 1);
  markedElement[name] = true;
}

export function removeElementMark(element: Element, name: string) {
  const owners = ownersByName.get(name);
  const count = owners?.counts.get(element);
  if (!owners) return;
  if (!count) return;
  const { counts, markedBefore } = owners;
  if (count > 1) {
    counts.set(element, count - 1);
    return;
  }
  counts.delete(element);
  if (!counts.size) {
    ownersByName.delete(name);
  }
  if (markedBefore.delete(element)) return;
  delete (element as MarkedElement)[name];
}
