import { useStoreState } from "@ariakit/solid";
import { createStore, init, setup } from "@ariakit/store";
import { createSignal, onCleanup, onSettled } from "solid-js";

interface Hotkey {
  key: string;
  handler: () => void;
}

export default function Example() {
  const hotkeys: Hotkey[] = [];
  const [panelAMounted, setPanelAMounted] = createSignal(true);

  onSettled(() => {
    const dispatchHotkeys = (event: KeyboardEvent) => {
      for (const hotkey of hotkeys) {
        if (hotkey.key === event.key) {
          hotkey.handler();
        }
      }
    };

    document.addEventListener("keydown", dispatchHotkeys);
    return () => document.removeEventListener("keydown", dispatchHotkeys);
  });

  const Panel = (props: { name: string }) => {
    const store = createStore({ count: 0 });
    const [active, setActive] = createSignal(true);
    const count = useStoreState(store, "count");

    setup(store, () => {
      const hotkey: Hotkey = {
        key: props.name.toLowerCase(),
        handler: () => store.setState("count", (count) => count + 1),
      };
      hotkeys.push(hotkey);

      return () => {
        hotkeys.splice(hotkeys.indexOf(hotkey), 1);
      };
    });

    // Keep the same disposer so unmount calls it again after stopping A.
    const stop = init(store);
    onCleanup(stop);

    return (
      <section>
        <p>
          {props.name} count: {count()}
        </p>
        {props.name === "A" && (
          <>
            <p>A active: {active() ? "yes" : "no"}</p>
            <button
              type="button"
              onClick={() => {
                stop();
                setActive(false);
              }}
            >
              Stop hotkey A
            </button>
          </>
        )}
      </section>
    );
  };

  return (
    <>
      {panelAMounted() && <Panel name="A" />}
      <Panel name="B" />
      <button type="button" onClick={() => setPanelAMounted(false)}>
        Hide panel A
      </button>
    </>
  );
}
