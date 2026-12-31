import { createSignal } from "solid-js";
import { createMenuSlot, Menu, MenuItem } from "./menu.solid.tsx";
import { Modal } from "./modal.solid.tsx";
import { Tooltip } from "./tooltip.solid.tsx";

export default function Example() {
  const OptionsMenu = createMenuSlot();
  const OptionsMenuBubblesVirtually = createMenuSlot(true);
  const [nested, setNested] = createSignal(false);
  const [sibling, setSibling] = createSignal(false);
  const [submenu, setSubmenu] = createSignal(false);
  const [slot, setSlot] = createSignal(false);
  const [slotSubmenu, setSlotSubmenu] = createSignal(false);
  const [slotBubblesVirtually, setSlotBubblesVirtually] = createSignal(false);
  const [slotBubblesVirtuallySubmenu, setSlotBubblesVirtuallySubmenu] =
    createSignal(false);

  const renderModal = (open: boolean, setOpen: (open: boolean) => void) => {
    if (!open) return null;

    return (
      <Modal title="Modal" onRequestClose={() => setOpen(false)}>
        <Tooltip text="Menu">
          <Menu label="Menu" tooltip>
            <MenuItem>Item 1</MenuItem>
            <MenuItem>Item 2</MenuItem>
            <Menu label="Item 3">
              <MenuItem>Item 3.1</MenuItem>
              <MenuItem>Item 3.2</MenuItem>
              <MenuItem>Item 3.3</MenuItem>
            </Menu>
          </Menu>
        </Tooltip>
      </Modal>
    );
  };

  return (
    <>
      <Menu label="Options">
        <MenuItem hideOnClick={false} onClick={() => setNested(true)}>
          Nested
        </MenuItem>
        <MenuItem hideOnClick={false} onClick={() => setSibling(true)}>
          Sibling
        </MenuItem>
        <MenuItem onClick={() => setSibling(true)}>
          Sibling (hideOnClick)
        </MenuItem>
        <Menu label="Submenu">
          <MenuItem hideOnClick={false} onClick={() => setNested(true)}>
            Nested
          </MenuItem>
          <MenuItem hideOnClick={false} onClick={() => setSibling(true)}>
            Sibling
          </MenuItem>
          <MenuItem onClick={() => setSibling(true)}>
            Sibling (hideOnClick)
          </MenuItem>
          <MenuItem hideOnClick={false} onClick={() => setSubmenu(true)}>
            Submenu
          </MenuItem>
          {renderModal(submenu(), setSubmenu)}
        </Menu>
        <OptionsMenu.Slot />
        <OptionsMenuBubblesVirtually.Slot />
        {renderModal(nested(), setNested)}
      </Menu>

      {renderModal(sibling(), setSibling)}

      <OptionsMenu.Fill>
        <MenuItem hideOnClick={false} onClick={() => setSlot(true)}>
          Slot
        </MenuItem>
        <MenuItem hideOnClick={false} onClick={() => setNested(true)}>
          Slot - Nested
        </MenuItem>
        <MenuItem hideOnClick={false} onClick={() => setSibling(true)}>
          Slot - Sibling
        </MenuItem>
        <MenuItem onClick={() => setSibling(true)}>
          Slot - Sibling (hideOnClick)
        </MenuItem>
        <Menu label="Slot - Submenu">
          <MenuItem hideOnClick={false} onClick={() => setNested(true)}>
            Slot - Nested
          </MenuItem>
          <MenuItem hideOnClick={false} onClick={() => setSibling(true)}>
            Slot - Sibling
          </MenuItem>
          <MenuItem onClick={() => setSibling(true)}>
            Slot - Sibling (hideOnClick)
          </MenuItem>
          <MenuItem hideOnClick={false} onClick={() => setSlotSubmenu(true)}>
            Slot - Submenu
          </MenuItem>
          {renderModal(slotSubmenu(), setSlotSubmenu)}
        </Menu>
        {renderModal(slot(), setSlot)}
      </OptionsMenu.Fill>

      <OptionsMenuBubblesVirtually.Fill>
        <MenuItem
          hideOnClick={false}
          onClick={() => setSlotBubblesVirtually(true)}
        >
          Slot (bubblesVirtually)
        </MenuItem>
        <MenuItem hideOnClick={false} onClick={() => setNested(true)}>
          Slot (bubblesVirtually) - Nested
        </MenuItem>
        <MenuItem hideOnClick={false} onClick={() => setSibling(true)}>
          Slot (bubblesVirtually) - Sibling
        </MenuItem>
        <MenuItem onClick={() => setSibling(true)}>
          Slot (bubblesVirtually) - Sibling (hideOnClick)
        </MenuItem>
        <Menu label="Slot (bubblesVirtually) - Submenu">
          <MenuItem hideOnClick={false} onClick={() => setNested(true)}>
            Slot (bubblesVirtually) - Nested
          </MenuItem>
          <MenuItem hideOnClick={false} onClick={() => setSibling(true)}>
            Slot (bubblesVirtually) - Sibling
          </MenuItem>
          <MenuItem onClick={() => setSibling(true)}>
            Slot (bubblesVirtually) - Sibling (hideOnClick)
          </MenuItem>
          <MenuItem
            hideOnClick={false}
            onClick={() => setSlotBubblesVirtuallySubmenu(true)}
          >
            Slot (bubblesVirtually) - Submenu
          </MenuItem>
          {renderModal(
            slotBubblesVirtuallySubmenu(),
            setSlotBubblesVirtuallySubmenu,
          )}
        </Menu>
        {renderModal(slotBubblesVirtually(), setSlotBubblesVirtually)}
      </OptionsMenuBubblesVirtually.Fill>
    </>
  );
}
