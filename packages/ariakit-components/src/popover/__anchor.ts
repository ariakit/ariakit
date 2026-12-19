import type { Store } from "@ariakit/store";
import { noop } from "@ariakit/utils";

interface AnchorState {
  anchor: { pinned: boolean };
  removeAnchorSetup: () => void;
}

// Connected stores share explicit pins, but each computes its own fallback.
export function getAnchorState(
  store?: Store & { __unstableAnchor?: AnchorState },
) {
  return (
    store?.__unstableAnchor ?? {
      anchor: { pinned: false },
      removeAnchorSetup: noop,
    }
  );
}
