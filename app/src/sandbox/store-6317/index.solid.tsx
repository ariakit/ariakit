import * as Ariakit from "@ariakit/solid";
import { createStore, subscribe, sync } from "@ariakit/store";
import { createSignal, onCleanup } from "solid-js";

export default function Example() {
  const likes = createStore({ count: 0 });
  const count = Ariakit.useStoreState(likes, "count");
  const [log, setLog] = createSignal<string[]>([]);
  let unsubscribeLogger: (() => void) | undefined;

  // The whole-store logger must observe the very dispatch that attached it.
  const unsubscribeCount = sync(likes, ["count"], (state) => {
    if (unsubscribeLogger) return;
    if (!state.count) return;
    unsubscribeLogger = subscribe(likes, null, (state, prevState) => {
      setLog((entries) => [...entries, `${prevState.count} -> ${state.count}`]);
    });
  });

  onCleanup(() => {
    unsubscribeCount();
    unsubscribeLogger?.();
  });

  return (
    <div>
      <Ariakit.Button
        onClick={() => likes.setState("count", (count) => count + 1)}
      >
        Like ({count()})
      </Ariakit.Button>
      <p>
        Activity log: <output>{log().join(", ") || "No activity yet"}</output>
      </p>
    </div>
  );
}
