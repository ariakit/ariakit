import {
  Combobox,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxProvider,
} from "@ariakit/solid";
import * as RadixPopover from "@radix-ui/react-popover";
import { Portal } from "@solidjs/web";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [content, setContent] = createSignal<HTMLDivElement | null>(null, {
    ownedWrite: true,
  });
  let input: HTMLInputElement | undefined;

  // Radix owns positioning and dismissal. Keep the Solid list in the same
  // provider as the input by portalling it into the Radix content node.
  const attachContent = (node: HTMLDivElement | null) => {
    setContent(node);
  };

  let host!: HTMLDivElement;
  let root: ReturnType<typeof createRoot> | undefined;
  onCleanup(() => root?.unmount());

  createEffect(open, (open) => {
    root ??= createRoot(host);
    const target = root;
    flushSync(() =>
      target.render(
        createElement(
          RadixPopover.Root,
          { open, onOpenChange: setOpen },
          createElement(RadixPopover.Anchor, {
            virtualRef: { current: input ?? null },
          }),
          createElement(RadixPopover.Content, {
            ref: attachContent,
            sideOffset: 8,
            onOpenAutoFocus: (event) => event.preventDefault(),
            onInteractOutside: (event) => {
              const target = event.target;
              if (
                target === input ||
                (target instanceof Node && content()?.contains(target))
              ) {
                event.preventDefault();
              }
            },
          }),
        ),
      ),
    );
  });

  return (
    <ComboboxProvider open={open()} setOpen={setOpen}>
      <ComboboxLabel class="label">Your favorite fruit</ComboboxLabel>
      <Combobox
        ref={(element) => {
          input = element;
        }}
        placeholder="e.g., Apple, Banana"
        class="combobox"
      />
      <div
        ref={(element) => {
          host = element;
        }}
        style={{ display: "contents" }}
      />
      <Show when={content()} keyed>
        {(node) => (
          <Portal mount={node}>
            <ComboboxList role="listbox" class="listbox">
              <ComboboxItem focusOnHover class="option" value="Apple">
                🍎 Apple
              </ComboboxItem>
              <ComboboxItem focusOnHover class="option" value="Grape">
                🍇 Grape
              </ComboboxItem>
              <ComboboxItem focusOnHover class="option" value="Orange">
                🍊 Orange
              </ComboboxItem>
              <ComboboxItem focusOnHover class="option" value="Strawberry">
                🍓 Strawberry
              </ComboboxItem>
              <ComboboxItem focusOnHover class="option" value="Watermelon">
                🍉 Watermelon
              </ComboboxItem>
            </ComboboxList>
          </Portal>
        )}
      </Show>
    </ComboboxProvider>
  );
}
