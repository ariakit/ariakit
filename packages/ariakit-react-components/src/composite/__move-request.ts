import * as Core from "@ariakit/components/composite/composite-store";
import { sync } from "@ariakit/store";
import { hasOwnProperty } from "@ariakit/utils";

type MoveStore = NonNullable<Core.CompositeStoreProps["store"]> &
  Partial<Pick<Core.CompositeStore, "item">>;

const cancelled = Symbol("cancelled");

interface MoveRequest {
  /**
   * The `CompositeFocusOnMove` instance that consumed the current move, or
   * `null` while none has.
   */
  consumedBy: object | null;
  targetId: Core.CompositeStoreState["activeId"] | typeof cancelled;
  /**
   * The stores of the mounted store hooks that share this request. They know
   * the items, but the source that the request belongs to can be a plain store.
   */
  itemStores: Set<MoveStore>;
}

/**
 * Tracks the current move per store. This has to outlive the component: `moves`
 * only counts requests, so a fresh instance can't tell whether a move was
 * consumed or what target a pending move asked for.
 */
const moveRequests = new WeakMap<MoveStore["getState"], MoveRequest>();

export function getMoveRequest(
  store: MoveStore,
  source?: MoveStore,
): MoveRequest {
  // Store hooks can return wrapper objects that share the same core store.
  // oxlint-disable-next-line typescript/unbound-method -- identity key, never called
  const key = store.getState;
  const cached = moveRequests.get(key);
  if (cached) return cached;
  const sourceState = source?.getState();
  // Share request history only when the source tracks both moves and activeId.
  // Otherwise, track requests locally without resetting inherited move counts.
  // https://github.com/ariakit/ariakit/pull/7572#discussion_r4067214071
  if (
    source &&
    sourceState &&
    hasOwnProperty(sourceState, "moves") &&
    hasOwnProperty(sourceState, "activeId")
  ) {
    // Preserve requests across provider remounts. Bind only new core stores:
    // source prop changes take effect after the core store is replaced.
    const request = getMoveRequest(source);
    moveRequests.set(key, request);
    return request;
  }
  const request: MoveRequest = {
    consumedBy: null,
    targetId: store.getState().activeId,
    itemStores: new Set(),
  };
  moveRequests.set(key, request);
  sync(store, ["moves", "activeId"], (state, prevState) => {
    if (state.moves !== prevState.moves) {
      request.consumedBy = null;
      request.targetId = state.activeId;
      return;
    }
    if (state.activeId === prevState.activeId) return;
    const { targetId } = request;
    if (targetId === cancelled) return;
    // The target is still active when only its ID changes.
    // https://github.com/ariakit/ariakit/issues/9056
    for (const itemStore of request.itemStores) {
      if (!Core.isSameItem(itemStore, targetId, state.activeId)) continue;
      request.targetId = state.activeId;
      return;
    }
    // `move` writes `activeId` before `moves`, so its count update replaces
    // this cancellation with the requested target.
    request.targetId = cancelled;
  });
  return request;
}
