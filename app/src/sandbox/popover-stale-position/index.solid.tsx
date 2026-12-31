import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

type UpdatePosition = NonNullable<Ariakit.PopoverProps["updatePosition"]>;

export default function Example() {
  const [placement, setPlacement] =
    createSignal<Ariakit.PopoverStoreState["placement"]>("bottom");
  const [stalePending, setStalePending] = createSignal(false);
  const [latestPending, setLatestPending] = createSignal(false);

  let releaseStaleUpdate = () => {};

  let releaseLatestUpdate = () => {};

  let delayStaleUpdate = false;
  let delayLatestUpdate = false;
  let latestPositioned = false;
  let latestUpdatePromise: Promise<void> | null = null;

  const popover = Ariakit.createPopoverStore({
    open: true,
    get placement() {
      return placement();
    },
  });

  const currentPlacement = Ariakit.useStoreState(popover, "currentPlacement");

  const updatePosition: UpdatePosition = async ({ updatePosition }) => {
    if (delayStaleUpdate) {
      delayStaleUpdate = false;
      setStalePending(true);
      await new Promise<void>((resolve) => {
        releaseStaleUpdate = resolve;
      });
      await updatePosition();
      setStalePending(false);
      return;
    }

    if (delayLatestUpdate && popover.getState().placement === "top") {
      setLatestPending(true);
      if (!latestPositioned) {
        latestPositioned = true;
        await updatePosition();
      }

      latestUpdatePromise ??= new Promise<void>((resolve) => {
        releaseLatestUpdate = () => {
          delayLatestUpdate = false;
          latestUpdatePromise = null;
          resolve();
        };
      });
      await latestUpdatePromise;
      setLatestPending(false);
      return;
    }

    await updatePosition();
  };

  return (
    <div
      style={{
        display: "grid",
        gap: "16px",
        "justify-items": "start",
        padding: "120px",
      }}
    >
      <button
        type="button"
        onClick={() => {
          delayLatestUpdate = true;
          latestPositioned = false;
          setPlacement("top");
        }}
      >
        Move top
      </button>
      <button
        type="button"
        onClick={() => {
          delayStaleUpdate = true;
          // Start a new positioning run without changing placement so it
          // becomes stale after the next placement update.
          popover.render();
        }}
      >
        Start stale update
      </button>
      <button type="button" onClick={() => releaseStaleUpdate()}>
        Release stale update
      </button>
      <button type="button" onClick={() => releaseLatestUpdate()}>
        Release latest update
      </button>
      <div>Pending stale update: {stalePending() ? "yes" : "no"}</div>
      <div>Pending latest update: {latestPending() ? "yes" : "no"}</div>
      <div>Current placement: {currentPlacement()}</div>
      <Ariakit.PopoverAnchor<"button">
        store={popover}
        render={(props) => <button {...props} type="button" />}
      >
        Anchor
      </Ariakit.PopoverAnchor>
      <Ariakit.Popover
        store={popover}
        flip={false}
        slide={false}
        sameWidth
        updatePosition={updatePosition}
        wrapperProps={{ id: "popover-stale-position-wrapper" }}
      >
        Popover
      </Ariakit.Popover>
    </div>
  );
}
