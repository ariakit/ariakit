import * as Ariakit from "@ariakit/solid";
import { onSettled } from "solid-js";
import "./style.css";

function hasSelectionWithin(element?: Element | null) {
  const selection = element?.ownerDocument.getSelection();
  if (!selection?.rangeCount) return false;
  const range = selection.getRangeAt(0);
  if (range.collapsed) return false;
  return !!element?.contains(range.commonAncestorContainer);
}

export default function Example() {
  let popoverRef: HTMLDivElement | undefined;
  let paragraphRef: HTMLParagraphElement | undefined;

  const popover = Ariakit.createPopoverStore();

  onSettled(() => {
    const popoverContainer = popoverRef;
    const paragraph = paragraphRef;
    if (!popoverContainer) return;
    if (!paragraph) return;
    const doc = paragraph.ownerDocument;
    const onMouseUp = () => {
      if (!hasSelectionWithin(paragraph)) return;
      popover.render();
      popover.setOpen(true);
    };
    const onSelect = () => {
      if (popoverContainer.contains(doc.activeElement)) return;
      if (hasSelectionWithin(paragraph)) {
        return popover.render();
      }
      popover.setOpen(false);
    };
    doc.addEventListener("mouseup", onMouseUp);
    doc.addEventListener("selectionchange", onSelect);
    return () => {
      doc.removeEventListener("mouseup", onMouseUp);
      doc.removeEventListener("selectionchange", onSelect);
    };
  });

  return (
    <div>
      <Ariakit.PopoverProvider store={popover} placement="top">
        <Ariakit.Popover
          autoFocusOnShow={false}
          hideOnInteractOutside={() => !hasSelectionWithin(paragraphRef)}
          ref={(node) => {
            popoverRef = node;
          }}
          class="popover"
          getAnchorRect={() => {
            const selection = paragraphRef?.ownerDocument.getSelection();
            if (!selection?.rangeCount) return null;
            const range = selection.getRangeAt(0);
            return range.getBoundingClientRect();
          }}
        >
          <Ariakit.PopoverArrow size={24} class="arrow" />
          <Ariakit.Button class="button secondary">Bookmark</Ariakit.Button>
          <Ariakit.Button class="button secondary">Edit</Ariakit.Button>
          <Ariakit.Button class="button secondary">Share</Ariakit.Button>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <p
        ref={(node) => {
          paragraphRef = node;
        }}
      >
        Lorem ipsum dolor, sit amet consectetur adipisicing elit. Odio, sed fuga
        necessitatibus aliquid expedita atque? Doloremque ea sequi totam
        laudantium laboriosam repellat quasi commodi omnis aut nulla. Numquam,
        beatae maxime.
      </p>
    </div>
  );
}
