import {
  afterPaint,
  beforePaint,
  contains,
  getAllTabbableIn,
  getDocument,
  chain,
  noop,
  assignStyle,
  orchestrate,
  setAttribute,
  setProperty,
  supportsInert,
} from "@ariakit/utils";
import { isHiddenDismiss } from "./__is-hidden-dismiss.ts";
import { hideElementFromAccessibilityTree } from "./disable-accessibility-tree-outside.ts";
import { isBackdrop } from "./is-backdrop.ts";
import { isFocusTrap } from "./is-focus-trap.ts";
import {
  addAncestorMarkCleanup,
  addCleanup,
  addElementMarkCleanup,
  finishCleanupWalk,
  restoreCleanups,
  startCleanupWalk,
} from "./tree-cleanup.ts";
import type { CleanupWalk, Cleanups, Elements, Ids } from "./tree-cleanup.ts";
import { walkTreeOutside } from "./walk-tree-outside.ts";

export function disableTree(
  element: Element | HTMLElement,
  ignoredElements?: Elements,
) {
  if (!("style" in element)) {
    return noop;
  }

  if (supportsInert()) {
    return setProperty(element, "inert", true);
  }

  const tabbableElements = getAllTabbableIn(element, true);
  const enableElements = tabbableElements.map((element) => {
    if (ignoredElements?.some((el) => el && contains(el, element))) {
      return noop;
    }

    const restoreFocusMethod = orchestrate(element, "focus", () => {
      element.focus = noop;

      return () => {
        // @ts-expect-error Delete focus method to restore original behavior
        delete element.focus;
      };
    });

    return chain(setAttribute(element, "tabindex", "-1"), restoreFocusMethod);
  });

  return chain(
    ...enableElements,
    hideElementFromAccessibilityTree(element),
    assignStyle(element, {
      pointerEvents: "none",
      userSelect: "none",
      cursor: "default",
    }),
  );
}

// The cleanups of the modal dialogs that disable elements. A dialog that
// restores its cleanups empties them, so empty ones don't count.
const disablingWalks = new Set<Cleanups>();
// The elements to disable after the next paint, in the order of the walks.
const pendingDisables = new Set<() => void>();
let cancelPaint: (() => void) | null = null;
// The documents that listen to input while elements wait for the paint, with
// the function that removes their listeners.
const inputDocuments = new Map<Document, () => void>();
// The ids of the dialogs that enabled elements in this frame.
const dialogsEnabledInThisFrame = new Set<string>();

function hasOtherDisablingWalk(previousCleanups?: Cleanups) {
  for (const cleanups of disablingWalks) {
    if (!cleanups.size) {
      disablingWalks.delete(cleanups);
      continue;
    }
    if (cleanups === previousCleanups) continue;

    return true;
  }

  return false;
}

function cancelScheduledDisables() {
  cancelPaint?.();
  cancelPaint = null;
  for (const removeListeners of inputDocuments.values()) {
    removeListeners();
  }
  inputDocuments.clear();
}

function flushPendingDisables() {
  cancelScheduledDisables();
  for (const disable of pendingDisables) {
    pendingDisables.delete(disable);
    disable();
  }
}

// Input that arrives before the paint, such as a Tab press queued while the
// dialog opened, must find the elements already disabled. The documents of all
// the walked elements listen, because a key press in any of them, such as in a
// frame with a persistent element, can move focus to an element that waits for
// the paint. The window of a frame isn't stored, because it throws when the
// frame navigates to another origin.
function listenToInput(doc: Document) {
  if (inputDocuments.has(doc)) return;
  const types = ["keydown", "pointerdown"] as const;
  for (const type of types) {
    doc.addEventListener(type, flushPendingDisables, true);
  }
  inputDocuments.set(doc, () => {
    for (const type of types) {
      doc.removeEventListener(type, flushPendingDisables, true);
    }
  });
}

function addPendingDisable(disable: () => void) {
  pendingDisables.add(disable);
  if (!cancelPaint) {
    cancelPaint = afterPaint(flushPendingDisables);
  }
}

function addDialogEnabledInThisFrame(id: string) {
  if (!dialogsEnabledInThisFrame.size) {
    beforePaint(() => dialogsEnabledInThisFrame.clear());
  }
  dialogsEnabledInThisFrame.add(id);
}

// Each `inert` change invalidates the style of the whole subtree, which can
// take a large part of the time to open a modal dialog on a large page. Only
// the dialog that disables the page first defers it until after the next paint,
// so the dialog shows before the page updates its style.
function canDeferDisable(id: string, previousCleanups?: Cleanups) {
  // Other modal dialogs disable elements in the same order as before, so the
  // disabled elements of one dialog never wait for the next paint while another
  // dialog walks the tree.
  if (hasOtherDisablingWalk(previousCleanups)) return false;
  // The next walks of the dialog change only parts of the page once it's
  // disabled, which is cheap.
  if (previousCleanups?.size && !pendingDisables.size) return false;

  // A dialog that enabled elements in this frame and walks again with the same
  // id, such as when its element or snapshot key changes, disables them again
  // at once, so the page doesn't lose `inert` while the dialog stays open. A
  // dialog that replaces another one defers, because the other one usually
  // moves focus on close, which updates the style of the enabled page anyway.
  if (dialogsEnabledInThisFrame.has(id)) return false;
  return true;
}

interface DisableTreeOutsideParams {
  id: string;
  element: Element;
  elements: Elements;
  defer: boolean;
}

function disableTreeOutside({
  id,
  element,
  elements,
  defer,
}: DisableTreeOutsideParams) {
  let restore: (() => void) | undefined;

  const disable = () => {
    restore = disableTree(element, elements);
  };

  if (defer) {
    addPendingDisable(disable);
  } else {
    disable();
  }

  return () => {
    if (pendingDisables.delete(disable)) {
      if (!pendingDisables.size) {
        cancelScheduledDisables();
      }
      return;
    }
    if (!restore) return;

    restore();
    addDialogEnabledInThisFrame(id);
  };
}

interface AddDisabledElementCleanupParams {
  walk: CleanupWalk;
  id: string;
  element: Element;
  elements: Elements;
  ids: Ids;
  defer: boolean;
}

function addDisabledElementCleanup({
  walk,
  id,
  element,
  elements,
  ids,
  defer,
}: AddDisabledElementCleanupParams) {
  if (isBackdrop(element, ...ids)) return;
  // Ignore focus trap elements connected to any of the dialog elements. See
  // dialog-menu "move back to menu button with Shift+Tab" test.
  if (isFocusTrap(element, ...ids)) return;

  // The hidden dismiss button renders next to the dialog, so it has to stay
  // operable for the assistive technology users it exists for. A dialog reaches
  // its own button here when the button is in its tree snapshot. The snapshot
  // taken on open predates the button, but a new snapshot has it, and so does
  // an element of the snapshot that the dialog moves into, such as when the
  // dialog moves out of a portal.
  // https://github.com/ariakit/ariakit/issues/7310
  if (isHiddenDismiss(element, ...ids)) return;
  addCleanup({
    walk,
    element,
    kind: "disable",
    setup: () => disableTreeOutside({ id, element, elements, defer }),
  });
}

function addRoleNoneCleanup(
  walk: CleanupWalk,
  ancestor: Element,
  elements: Elements,
) {
  // Parent accessible elements that are not part of the modal context should
  // have their role set to "none" so that they are not exposed to screen
  // readers.
  if (!ancestor.hasAttribute("role")) return;
  if (elements.some((el) => el && contains(el, ancestor))) return;
  addCleanup({
    walk,
    element: ancestor,
    kind: "role",
    setup: () => setAttribute(ancestor, "role", "none"),
  });
}

// Marks and disables the element tree outside the dialog in a single walk.
// Modal dialogs always need both marking and disabling outside elements, so
// this combines their callbacks to avoid walking the tree twice on open.
//
// With `previousCleanups`, the elements that stay disabled are not touched.
// Each `inert` change invalidates the style of the whole subtree, so restoring
// and disabling the same elements again is expensive on large pages.
// https://github.com/ariakit/ariakit/issues/7697
//
// The marks are set at once. The elements are disabled after the next paint
// when `canDeferDisable` allows it and the walk finds a backdrop.
export function markAndDisableTreeOutside(
  id: string,
  elements: Elements,
  previousCleanups?: Cleanups,
  movedBetweenRoots = false,
) {
  // TODO: Remove this when all supported browsers have `inert`. Without it,
  // `disableTree` disables only the elements that are tabbable at that time, so
  // the walk must disable the whole tree again.
  if (previousCleanups && !supportsInert()) {
    restoreCleanups(previousCleanups);
  }

  // A modal moving between a shadow tree and the document is already
  // interactive, so disable its new surroundings immediately.
  const defer = !movedBetweenRoots && canDeferDisable(id, previousCleanups);
  if (!defer) {
    flushPendingDisables();
  }

  const walk = startCleanupWalk(previousCleanups);
  const ids = elements.map((el) => el?.id);
  let hasBackdrop = false;

  walkTreeOutside(
    id,
    elements,
    (element) => {
      if (isBackdrop(element, ...ids)) {
        hasBackdrop = true;
      }
      addElementMarkCleanup({ walk, element, id, ids });
      addDisabledElementCleanup({ walk, id, element, elements, ids, defer });
    },
    (ancestor, element) => {
      addAncestorMarkCleanup({ walk, ancestor, element, id });
      addRoleNoneCleanup(walk, ancestor, elements);
    },
  );

  // This synchronously restores the elements that are no longer outside, so
  // that they can receive focus in the same commit.
  const cleanups = finishCleanupWalk(walk);
  if (previousCleanups) {
    disablingWalks.delete(previousCleanups);
  }
  disablingWalks.add(cleanups);

  // Until the paint, the backdrop keeps the pointer away from the page below
  // it, frames included. Without a backdrop, a click could reach them, so the
  // elements are disabled at once.
  if (!hasBackdrop) {
    flushPendingDisables();
  }
  if (pendingDisables.size) {
    for (const element of elements) {
      if (!element) continue;
      listenToInput(getDocument(element));
    }
  }

  return cleanups;
}
