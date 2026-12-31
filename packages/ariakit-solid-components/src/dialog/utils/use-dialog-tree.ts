import { contains } from "@ariakit/utils";
import { createRenderEffect, createSignal, untrack } from "solid-js";
import type { DialogStore } from "../dialog-store.ts";
import type { DialogOptions } from "../dialog.tsx";
import {
  addOpenDialog,
  getEarlierOpenDialogElements,
  notifyOpenDialogElementChange,
  removeOpenDialog,
} from "./__open-dialogs.ts";
import { addToWalkTreeSnapshot } from "./__walk-tree-snapshot.ts";
import { markAndDisableTreeOutside } from "./disable-tree.ts";
import { markTreeInside, markTreeOutside } from "./mark-tree-outside.ts";
import { restoreCleanups } from "./tree-cleanup.ts";
import type { Cleanups } from "./tree-cleanup.ts";
import { createWalkTreeSnapshot } from "./walk-tree-outside.ts";

const openModalPortals = new WeakSet<HTMLElement>();

/**
 * Returns default modal portals that are later in the same root and still
 * pending in the current layout pass. Portals in the established stack are
 * excluded so this only coordinates the dialogs opening in the same cohort.
 */
function getLaterOpenModalPortals(dialog: HTMLElement) {
  if (!dialog.isConnected) return [];
  const root = dialog.getRootNode() as Document | ShadowRoot;
  const dialogs = root.querySelectorAll<HTMLElement>(
    "[data-dialog][data-dialog-portal][data-open]",
  );
  const portals: HTMLElement[] = [];
  let foundDialog = false;
  for (const currentDialog of dialogs) {
    if (currentDialog === dialog) {
      foundDialog = true;
      continue;
    }
    if (!foundDialog) continue;

    const portalId = currentDialog.getAttribute("data-dialog-portal");
    if (!portalId) continue;

    const portal = root.getElementById(portalId);
    if (!portal) continue;
    if (!contains(portal, currentDialog)) continue;

    // Active portals belong to an established stack. DOM order is only used to
    // break ties between dialogs opening in the same layout pass.
    if (openModalPortals.has(portal)) continue;
    portals.push(portal);
  }

  return portals;
}

interface TreeOptions {
  store: DialogStore;
  props: DialogOptions;
  id: () => string;
  open: () => boolean;
  content: () => HTMLElement | null;
  modal: () => boolean;
  defaultModalPortal: () => boolean;
  portal: () => HTMLElement | null;
  backdrop: () => HTMLElement | null;
  hiddenDismiss: () => HTMLElement | null;
  nested: () => HTMLElement[];
}

/** Maintain one position in the open stack and one snapshot per opening. */
export function useDialogTree(options: TreeOptions) {
  const { store, props, content, portal, backdrop, hiddenDismiss } = options;
  const ref = {
    get current() {
      return content();
    },
  };
  const [changes, notify] = createSignal(0, { ownedWrite: true });
  let outside: Cleanups | undefined;
  let restoreSnapshot: (() => void) | undefined;
  let root: Node | undefined;
  let portalNode: HTMLElement | null = null;
  let peers: HTMLElement[] = [];

  createRenderEffect(options.open, (open) => {
    if (!open) return;

    return () => {
      removeOpenDialog(ref);
      if (portalNode) {
        openModalPortals.delete(portalNode);
      }
      portalNode = null;
      peers = [];
    };
  });

  createRenderEffect(
    () => ({
      node: content(),
      portal: portal(),
      wrapper: props.unstable_wrapperElement,
      backdrop: backdrop(),
      dismiss: hiddenDismiss(),
    }),
    ({ node }) => {
      if (!node) return;
      addOpenDialog(ref, {
        getOutsideCleanups: () => outside,
        getPortalNode: portal,
        getWrapperElement: () => props.unstable_wrapperElement,
        getBackdropElement: backdrop,
        getHiddenDismissElement: hiddenDismiss,
        onEarlierDialogElementChange: () => notify((count) => count + 1),
      });
      notifyOpenDialogElementChange(ref);
    },
  );

  // A replacement within the same root must not pick up new elements that were
  // absent on open. Composed components can explicitly request a reset.
  createRenderEffect(
    () => ({
      id: options.id(),
      open: options.open(),
      key: props.unstable_treeSnapshotKey,
    }),
    () => () => {
      restoreSnapshot?.();
      root = undefined;
      restoreSnapshot = undefined;
      if (outside) {
        restoreCleanups(outside);
      }
      outside = undefined;
    },
  );

  createRenderEffect(
    () => ({
      node: content(),
      id: options.id(),
      key: props.unstable_treeSnapshotKey,
      modal: options.modal(),
      nested: options.nested(),
      changes: changes(),
      defaultPortal: options.defaultModalPortal() ? portal() : null,
    }),
    ({ node, id, modal, nested, defaultPortal }) => {
      if (!node?.isConnected || !id) {
        if (outside) {
          restoreCleanups(outside);
        }
        outside = undefined;
        return;
      }
      if (defaultPortal !== portalNode) {
        if (portalNode) {
          openModalPortals.delete(portalNode);
        }
        portalNode = defaultPortal;
        peers = portalNode ? getLaterOpenModalPortals(node) : [];
        if (portalNode) {
          openModalPortals.add(portalNode);
        }
      }

      const moved = !!root && root !== node.getRootNode();
      if (!root || moved) {
        restoreSnapshot?.();
        root = node.getRootNode();
        restoreSnapshot = createWalkTreeSnapshot(id, [node]);
      }

      const restoreEarlier = addToWalkTreeSnapshot(
        id,
        untrack(() => getEarlierOpenDialogElements(ref)),
      );
      const elements = [
        node,
        ...(untrack(() => props.getPersistentElements?.()) ?? []),
        ...peers,
        ...nested,
      ];
      const restoreInside = markTreeInside(node, elements);
      outside = modal
        ? markAndDisableTreeOutside(id, elements, outside, moved)
        : markTreeOutside(
            id,
            [store.getState().disclosureElement, ...elements],
            outside,
          );

      return () => {
        restoreEarlier();
        restoreInside();
      };
    },
  );

  return ref;
}
