import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";

export function Tooltip(props: { text: string; children?: JSX.Element }) {
  return (
    <Ariakit.TooltipProvider>
      {props.children}
      <Ariakit.PortalContext value={globalThis.document?.body}>
        <Ariakit.Tooltip
          unmountOnHide
          hideOnEscape={(event) => {
            event.stopPropagation();
            return true;
          }}
          class="z-100 rounded-md border border-gray-300 bg-white px-2 py-1 text-sm text-black shadow-sm"
        >
          {props.text}
        </Ariakit.Tooltip>
      </Ariakit.PortalContext>
    </Ariakit.TooltipProvider>
  );
}
