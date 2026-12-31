import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { createSignal, Show } from "solid-js";
import { styles } from "../styles.solid.ts";

// The store gets the open state from the Tooltip component, so the tooltip must
// render for this to work, even though it was never open before.
function ControlledTooltip() {
  const [open, setOpen] = createSignal(false);

  return (
    <ak.TooltipProvider>
      <ak.TooltipAnchor<typeof ak.Button<"button">>
        render={(props) => <ak.Button {...props} {...styles(button)} />}
        onClick={() => setOpen(true)}
        showOnHover={false}
      >
        Copy link
      </ak.TooltipAnchor>
      <ak.Tooltip
        {...styles(tooltip)}
        open={open()}
        onClose={() => setOpen(false)}
      >
        Link copied
      </ak.Tooltip>
    </ak.TooltipProvider>
  );
}

// The label type logs a deprecation warning, so it renders on demand.
function LabelTooltip() {
  const [show, setShow] = createSignal(false);

  return (
    <Show
      when={show()}
      fallback={
        <ak.Button {...styles(button)} onClick={() => setShow(true)}>
          Show favorites
        </ak.Button>
      }
    >
      <ak.TooltipProvider type="label">
        <ak.TooltipAnchor<typeof ak.Button<"button">>
          render={(props) => <ak.Button {...props} {...styles(button)} />}
        >
          ★
        </ak.TooltipAnchor>
        <ak.Tooltip {...styles(tooltip)}>Add to favorites</ak.Tooltip>
      </ak.TooltipProvider>
    </Show>
  );
}

export default function Example() {
  return (
    <div class="flex flex-wrap gap-20 p-20">
      <ak.TooltipProvider timeout={20} hideTimeout={20}>
        <ak.TooltipAnchor<typeof ak.Button<"button">>
          render={(props) => <ak.Button {...props} {...styles(button)} />}
        >
          Bold
        </ak.TooltipAnchor>
        <ak.Tooltip {...styles(tooltip)}>Makes the text bold</ak.Tooltip>
      </ak.TooltipProvider>
      <ak.TooltipProvider>
        <ak.TooltipAnchor<typeof ak.Button<"button">>
          render={(props) => <ak.Button {...props} {...styles(button)} />}
          aria-describedby="save-description"
        >
          Save
        </ak.TooltipAnchor>
        <ak.Tooltip {...styles(tooltip)} id="save-description">
          Saves a copy to your account
        </ak.Tooltip>
      </ak.TooltipProvider>
      <ControlledTooltip />
      <LabelTooltip />
      <ak.TooltipProvider>
        <ak.TooltipAnchor<typeof ak.Button<"button">>
          render={(props) => <ak.Button {...props} {...styles(button)} />}
        >
          Zoom
        </ak.TooltipAnchor>
        <ak.Tooltip {...styles(tooltip)} alwaysVisible>
          Zoom level: 100%
        </ak.Tooltip>
      </ak.TooltipProvider>
      <ak.TooltipProvider>
        <ak.TooltipAnchor<typeof ak.Button<"button">>
          render={(props) => <ak.Button {...props} {...styles(button)} />}
        >
          Sync
        </ak.TooltipAnchor>
        <ak.Tooltip {...styles(tooltip)} hidden={false}>
          Last sync: today
        </ak.Tooltip>
      </ak.TooltipProvider>
    </div>
  );
}
