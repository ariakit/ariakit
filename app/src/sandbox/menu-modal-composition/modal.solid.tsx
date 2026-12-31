import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, onCleanup } from "solid-js";
import { MenuContext, ModalContext } from "./menu.solid.tsx";
import { Tooltip } from "./tooltip.solid.tsx";

interface ModalProps {
  title: string;
  onRequestClose: () => void;
  children?: JSX.Element;
}

// The WordPress modal is React-only. Match its body portal, initial focus,
// dismiss button and independently scoped menu in Solid.
export function Modal(props: ModalProps) {
  // WordPress returns focus to the opener even after a backdrop click.
  const opener = globalThis.document?.activeElement;

  onCleanup(() => {
    if (opener instanceof HTMLElement) {
      queueMicrotask(() => opener.focus());
    }
  });

  const [dialog, setDialog] = createSignal<HTMLDivElement | null>(null);

  // Like WordPress, hide existing body siblings from assistive technology. New
  // portals, such as the menu inside this modal, stay accessible.
  createEffect(dialog, (node) => {
    if (!node) return;
    const siblings = Array.from(node.ownerDocument.body.children).filter(
      (element) =>
        !element.contains(node) &&
        !element.matches(
          'script, [hidden], [aria-hidden], [aria-live], [role="alert"], [role="status"], [role="log"], [role="marquee"], [role="timer"]',
        ),
    );

    for (const sibling of siblings) {
      sibling.setAttribute("aria-hidden", "true");
    }

    return () => {
      for (const sibling of siblings) {
        sibling.removeAttribute("aria-hidden");
      }
    };
  });

  return (
    <Ariakit.PortalContext value={globalThis.document?.body}>
      <Ariakit.Dialog
        open
        onClose={props.onRequestClose}
        ref={setDialog}
        initialFocus={dialog}
        class="fixed inset-8 z-50 m-auto flex h-fit max-h-[calc(100vh-4rem)] max-w-xl flex-col overflow-auto rounded-xl bg-white p-4 text-black shadow-2xl outline-none"
        backdrop={(attrs) => (
          <div {...attrs} class="fixed inset-0 z-50 bg-black/20" />
        )}
      >
        <header class="flex items-center justify-between gap-4">
          <Ariakit.DialogHeading>{props.title}</Ariakit.DialogHeading>
          <Tooltip text="Close">
            <Ariakit.DialogDismiss
              class="inline-flex size-10 items-center justify-center"
              aria-label="Close"
              render={(attrs) => (
                <Ariakit.TooltipAnchor<"button">
                  {...attrs}
                  disabled={!!attrs.disabled}
                  render={(button) => <button {...button} />}
                />
              )}
            />
          </Tooltip>
        </header>
        <ModalContext value={true}>
          <MenuContext value={null}>{props.children}</MenuContext>
        </ModalContext>
      </Ariakit.Dialog>
    </Ariakit.PortalContext>
  );
}
