import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { floatingFrame } from "@ariakit/ui/styles/floating-frame";
import { hovercard } from "@ariakit/ui/styles/hovercard";
import { popover } from "@ariakit/ui/styles/popover";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { Suspense, useState, useSyncExternalStore } from "react";
import type { ComponentType, ReactNode } from "react";

interface PopupProps {
  children: ReactNode;
}

function DeliveryPopover({ children }: PopupProps) {
  const [open, setOpen] = useState(true);
  return (
    <ak.PopoverProvider>
      <ak.PopoverDisclosure {...button.jsx()}>Delivery</ak.PopoverDisclosure>
      <ak.Popover
        {...popover.jsx()}
        aria-label="Delivery"
        open={open}
        onClose={() => setOpen(false)}
        // The popover opens with the page, so it doesn't take the focus.
        autoFocusOnShow={false}
      >
        <ak.PopoverArrow />
        {children}
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

function CustomerHovercard({ children }: PopupProps) {
  const [open, setOpen] = useState(true);
  return (
    <ak.HovercardProvider>
      <ak.HovercardAnchor href="#customer">Customer</ak.HovercardAnchor>
      <ak.Hovercard
        {...hovercard.jsx()}
        aria-label="Customer"
        open={open}
        onClose={() => setOpen(false)}
      >
        <ak.HovercardArrow />
        {children}
      </ak.Hovercard>
    </ak.HovercardProvider>
  );
}

function TotalTooltip({ children }: PopupProps) {
  const [open, setOpen] = useState(true);
  return (
    <ak.TooltipProvider>
      <ak.TooltipAnchor render={<ak.Button {...button.jsx()} />}>
        Total
      </ak.TooltipAnchor>
      <ak.Tooltip
        {...tooltip.jsx()}
        portal={false}
        open={open}
        onClose={() => setOpen(false)}
      >
        <ak.TooltipArrow />
        {children}
      </ak.Tooltip>
    </ak.TooltipProvider>
  );
}

function RefundPopover({ children }: PopupProps) {
  return (
    <ak.PopoverProvider>
      <ak.PopoverDisclosure {...button.jsx()}>Refund</ak.PopoverDisclosure>
      <ak.Popover {...popover.jsx()} aria-label="Refund">
        <ak.PopoverArrow />
        {children}
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

const subscribe = () => () => {};

// Stands for a choice that only the browser knows, such as one in the local
// storage. It changes right after React hydrates the page.
function usePinned() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

function NotesPopover({ children }: PopupProps) {
  const pinned = usePinned();
  return (
    <ak.PopoverProvider>
      <div>
        <ak.PopoverDisclosure {...button.jsx()}>Notes</ak.PopoverDisclosure>
        {/* A closed popover has no position, so it shows at the start of this
        element. The popover style shows only an open popover. */}
        <div className="relative mt-4">
          <ak.Popover
            {...floatingFrame.jsx()}
            aria-label="Notes"
            alwaysVisible={pinned}
          >
            {children}
          </ak.Popover>
        </div>
      </div>
    </ak.PopoverProvider>
  );
}

export function UpdateTime() {
  return <time>today</time>;
}

interface ExampleProps {
  // The tests pass a component that loads its code later.
  Time?: ComponentType;
}

// The popups don't use a portal, so their content is in the HTML from the
// server, also when they are closed. A popup can change while its content still
// waits for its code. For example, the `open` prop reaches the store only after
// React hydrates the popup. Then, React replaces the content with the fallback
// if a context above the content changes. The content comes from this
// component, which never renders again, so only the popup can cause that.
export default function Example({ Time = UpdateTime }: ExampleProps) {
  // With React 19, a Suspense boundary that is a direct child of the popup
  // keeps its content either way, so it's inside another element.
  const content = (
    <p>
      Updated{" "}
      <Suspense fallback="Loading">
        <Time />
      </Suspense>
    </p>
  );
  return (
    <div className="flex gap-24 p-20">
      <DeliveryPopover>{content}</DeliveryPopover>
      <CustomerHovercard>{content}</CustomerHovercard>
      <TotalTooltip>{content}</TotalTooltip>
      <RefundPopover>{content}</RefundPopover>
      <NotesPopover>{content}</NotesPopover>
    </div>
  );
}
