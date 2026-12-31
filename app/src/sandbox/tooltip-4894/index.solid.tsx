import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [showForcedTooltips, setShowForcedTooltips] = createSignal(false);
  // Mounting a forced-open tooltip can synchronously request a close.
  const [forcedCloseRequests, setForcedCloseRequests] = createSignal(0, {
    ownedWrite: true,
  });
  const [managedTooltips, setManagedTooltips] = createSignal({
    one: false,
    two: false,
  });

  type ManagedTooltip = keyof ReturnType<typeof managedTooltips>;

  const setForcedOpen = (open: boolean) => {
    if (open) return;
    setForcedCloseRequests((count) => count + 1);
  };

  const setManagedOpen = (key: ManagedTooltip) => (open: boolean) => {
    setManagedTooltips((tooltips) => ({ ...tooltips, [key]: open }));
  };

  const openManagedTooltip = (key: ManagedTooltip) => () => {
    setManagedTooltips((tooltips) => ({ ...tooltips, [key]: true }));
  };

  return (
    <div
      style={{
        display: "flex",
        "flex-direction": "column",
        gap: "40px",
        padding: "40px",
      }}
    >
      <div>Forced close requests: {forcedCloseRequests()}</div>
      <button type="button" onClick={() => setShowForcedTooltips(true)}>
        Show forced tooltips
      </button>
      {showForcedTooltips() && (
        <div style={{ display: "flex", gap: "40px" }}>
          <Ariakit.TooltipProvider open setOpen={setForcedOpen}>
            <Ariakit.TooltipAnchor>forced one</Ariakit.TooltipAnchor>
            <Ariakit.Tooltip>FORCED ONE</Ariakit.Tooltip>
          </Ariakit.TooltipProvider>
          <Ariakit.TooltipProvider open setOpen={setForcedOpen}>
            <Ariakit.TooltipAnchor>forced two</Ariakit.TooltipAnchor>
            <Ariakit.Tooltip>FORCED TWO</Ariakit.Tooltip>
          </Ariakit.TooltipProvider>
          <Ariakit.TooltipProvider open setOpen={setForcedOpen}>
            <Ariakit.TooltipAnchor>forced three</Ariakit.TooltipAnchor>
            <Ariakit.Tooltip>FORCED THREE</Ariakit.Tooltip>
          </Ariakit.TooltipProvider>
        </div>
      )}
      <div style={{ display: "flex", gap: "8px" }}>
        <button type="button" onClick={openManagedTooltip("one")}>
          Open managed one
        </button>
        <button type="button" onClick={openManagedTooltip("two")}>
          Open managed two
        </button>
      </div>
      <div style={{ display: "flex", gap: "40px" }}>
        <Ariakit.TooltipProvider
          open={managedTooltips().one}
          setOpen={setManagedOpen("one")}
        >
          <Ariakit.TooltipAnchor>managed one</Ariakit.TooltipAnchor>
          <Ariakit.Tooltip>MANAGED ONE</Ariakit.Tooltip>
        </Ariakit.TooltipProvider>
        <Ariakit.TooltipProvider
          open={managedTooltips().two}
          setOpen={setManagedOpen("two")}
        >
          <Ariakit.TooltipAnchor>managed two</Ariakit.TooltipAnchor>
          <Ariakit.Tooltip>MANAGED TWO</Ariakit.Tooltip>
        </Ariakit.TooltipProvider>
      </div>
    </div>
  );
}
