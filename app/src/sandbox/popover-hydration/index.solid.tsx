import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { floatingFrame } from "@ariakit/ui/styles/floating-frame";
import { hovercard } from "@ariakit/ui/styles/hovercard";
import { popover } from "@ariakit/ui/styles/popover";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import type { JSX } from "@solidjs/web";
import { createSignal, Loading, onSettled } from "solid-js";
import type { Component } from "solid-js";
import { styles } from "../styles.solid.ts";

interface PopupProps {
  children: JSX.Element;
}

function DeliveryPopover(props: PopupProps) {
  const [open, setOpen] = createSignal(true);

  return (
    <ak.PopoverProvider>
      <ak.PopoverDisclosure {...styles(button)}>Delivery</ak.PopoverDisclosure>
      <ak.Popover
        {...styles(popover)}
        aria-label="Delivery"
        open={open()}
        onClose={() => setOpen(false)}
        // The popover opens with the page, so it doesn't take the focus.
        autoFocusOnShow={false}
      >
        <ak.PopoverArrow />
        {props.children}
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

function CustomerHovercard(props: PopupProps) {
  const [open, setOpen] = createSignal(true);

  return (
    <ak.HovercardProvider>
      <ak.HovercardAnchor href="#customer">Customer</ak.HovercardAnchor>
      <ak.Hovercard
        {...styles(hovercard)}
        aria-label="Customer"
        open={open()}
        onClose={() => setOpen(false)}
      >
        <ak.HovercardArrow />
        {props.children}
      </ak.Hovercard>
    </ak.HovercardProvider>
  );
}

function TotalTooltip(props: PopupProps) {
  const [open, setOpen] = createSignal(true);

  return (
    <ak.TooltipProvider>
      <ak.TooltipAnchor<typeof ak.Button<"button">>
        render={(props) => <ak.Button {...props} {...styles(button)} />}
      >
        Total
      </ak.TooltipAnchor>
      <ak.Tooltip
        {...styles(tooltip)}
        portal={false}
        open={open()}
        onClose={() => setOpen(false)}
      >
        <ak.TooltipArrow />
        {props.children}
      </ak.Tooltip>
    </ak.TooltipProvider>
  );
}

function RefundPopover(props: PopupProps) {
  return (
    <ak.PopoverProvider>
      <ak.PopoverDisclosure {...styles(button)}>Refund</ak.PopoverDisclosure>
      <ak.Popover {...styles(popover)} aria-label="Refund">
        <ak.PopoverArrow />
        {props.children}
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

// A preference from local storage becomes available after hydration.
function NotesPopover(props: PopupProps) {
  const [pinned, setPinned] = createSignal(false);

  onSettled(() => {
    setPinned(true);
  });

  return (
    <ak.PopoverProvider>
      <div>
        <ak.PopoverDisclosure {...styles(button)}>Notes</ak.PopoverDisclosure>
        {/* A closed popover has no position, so it shows at the start of this
        element. The popover style shows only an open popover. */}
        <div class="relative mt-4">
          <ak.Popover
            {...styles(floatingFrame)}
            aria-label="Notes"
            alwaysVisible={pinned()}
          >
            {props.children}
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
  Time?: Component;
}

// Each popup gets its own server-rendered content and loading boundary.
export default function Example({ Time = UpdateTime }: ExampleProps) {
  const Content = () => (
    <p>
      Updated{" "}
      <Loading fallback="Loading">
        <Time />
      </Loading>
    </p>
  );

  return (
    <div class="flex gap-24 p-20">
      <DeliveryPopover>
        <Content />
      </DeliveryPopover>
      <CustomerHovercard>
        <Content />
      </CustomerHovercard>
      <TotalTooltip>
        <Content />
      </TotalTooltip>
      <RefundPopover>
        <Content />
      </RefundPopover>
      <NotesPopover>
        <Content />
      </NotesPopover>
    </div>
  );
}
