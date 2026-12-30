import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { useState } from "react";

// The store gets the open state from the Tooltip component, so the tooltip must
// render for this to work, even though it was never open before.
function ControlledTooltip() {
  const [open, setOpen] = useState(false);
  return (
    <ak.TooltipProvider>
      <ak.TooltipAnchor
        render={<ak.Button {...button.jsx()} onClick={() => setOpen(true)} />}
        showOnHover={false}
      >
        Copy link
      </ak.TooltipAnchor>
      <ak.Tooltip {...tooltip.jsx()} open={open} onClose={() => setOpen(false)}>
        Link copied
      </ak.Tooltip>
    </ak.TooltipProvider>
  );
}

// The label type logs a deprecation warning, so it renders on demand.
function LabelTooltip() {
  const [show, setShow] = useState(false);
  if (!show) {
    return (
      <ak.Button {...button.jsx()} onClick={() => setShow(true)}>
        Show favorites
      </ak.Button>
    );
  }
  return (
    <ak.TooltipProvider type="label">
      <ak.TooltipAnchor render={<ak.Button {...button.jsx()} />}>
        ★
      </ak.TooltipAnchor>
      <ak.Tooltip {...tooltip.jsx()}>Add to favorites</ak.Tooltip>
    </ak.TooltipProvider>
  );
}

export default function Example() {
  return (
    <div className="flex flex-wrap gap-20 p-20">
      <ak.TooltipProvider timeout={20} hideTimeout={20}>
        <ak.TooltipAnchor render={<ak.Button {...button.jsx()} />}>
          Bold
        </ak.TooltipAnchor>
        <ak.Tooltip {...tooltip.jsx()}>Makes the text bold</ak.Tooltip>
      </ak.TooltipProvider>
      <ak.TooltipProvider>
        <ak.TooltipAnchor
          render={<ak.Button {...button.jsx()} />}
          aria-describedby="save-description"
        >
          Save
        </ak.TooltipAnchor>
        <ak.Tooltip {...tooltip.jsx()} id="save-description">
          Saves a copy to your account
        </ak.Tooltip>
      </ak.TooltipProvider>
      <ControlledTooltip />
      <LabelTooltip />
      <ak.TooltipProvider>
        <ak.TooltipAnchor render={<ak.Button {...button.jsx()} />}>
          Zoom
        </ak.TooltipAnchor>
        <ak.Tooltip {...tooltip.jsx()} alwaysVisible>
          Zoom level: 100%
        </ak.Tooltip>
      </ak.TooltipProvider>
      <ak.TooltipProvider>
        <ak.TooltipAnchor render={<ak.Button {...button.jsx()} />}>
          Sync
        </ak.TooltipAnchor>
        <ak.Tooltip {...tooltip.jsx()} hidden={false}>
          Last sync: today
        </ak.Tooltip>
      </ak.TooltipProvider>
    </div>
  );
}
