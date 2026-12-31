import * as Ariakit from "@ariakit/solid";
import { onSettled } from "solid-js";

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
    const popoverElement = popoverRef;
    const paragraph = paragraphRef;
    if (!popoverElement) return;
    if (!paragraph) return;

    const document = paragraph.ownerDocument;

    const onMouseUp = () => {
      if (!hasSelectionWithin(paragraph)) return;
      popover.render();
      popover.setOpen(true);
    };

    const onSelectionChange = () => {
      if (popoverElement.contains(document.activeElement)) return;
      if (hasSelectionWithin(paragraph)) {
        popover.render();
        return;
      }

      popover.setOpen(false);
    };

    document.addEventListener("mouseup", onMouseUp);
    document.addEventListener("selectionchange", onSelectionChange);

    return () => {
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("selectionchange", onSelectionChange);
    };
  });

  return (
    <Ariakit.PopoverProvider store={popover} placement="top">
      <Ariakit.Popover
        autoFocusOnShow={false}
        hideOnInteractOutside={() => !hasSelectionWithin(paragraphRef)}
        ref={(node) => {
          popoverRef = node;
        }}
        getAnchorRect={() => {
          const selection = paragraphRef?.ownerDocument.getSelection();
          if (!selection?.rangeCount) return null;
          return selection.getRangeAt(0).getBoundingClientRect();
        }}
      >
        <Ariakit.Button>Bookmark</Ariakit.Button>
        <Ariakit.Button>Edit</Ariakit.Button>
        <Ariakit.Button>Share</Ariakit.Button>
      </Ariakit.Popover>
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
    </Ariakit.PopoverProvider>
  );
}
