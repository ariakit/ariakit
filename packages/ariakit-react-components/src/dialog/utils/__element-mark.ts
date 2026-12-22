// Another version of this module on the page can set the property to true.
type MarkedElement = Element & Record<string, number | boolean | undefined>;

/**
 * Adds a mark to the element. A mark is a property that counts its owners, so
 * the element keeps the mark until all of them remove it. A walk marks every
 * element outside the dialog, which can be thousands, so this doesn't allocate
 * anything for each element.
 */
export function addElementMark(element: Element, name: string) {
  const markedElement = element as MarkedElement;
  markedElement[name] = Number(markedElement[name] ?? 0) + 1;
}

export function removeElementMark(element: Element, name: string) {
  const markedElement = element as MarkedElement;
  const count = Number(markedElement[name] ?? 0) - 1;
  if (count > 0) {
    markedElement[name] = count;
    return;
  }
  delete markedElement[name];
}
