import * as Ariakit from "@ariakit/solid";
import { createSignal, For } from "solid-js";
import { Dialog } from "./dialog.solid.tsx";
import { Add, PlaylistAdd } from "./icons.solid.tsx";
import { Menu } from "./menu.solid.tsx";

function createDisclosure(defaultOpen = false) {
  const [open, setVisible] = createSignal(defaultOpen);
  const [mounted, setMounted] = createSignal(defaultOpen);

  const setOpen = (next: boolean) => {
    if (next) {
      setMounted(true);
    }
    setVisible(next);
  };

  const show = () => setOpen(true);
  const hide = () => setOpen(false);
  const unmount = () => setMounted(false);
  return { open, mounted, setOpen, show, hide, unmount };
}

export default function Example() {
  const [menuInitialFocusRef, setMenuInitialFocusRef] =
    createSignal<Ariakit.MenuProps["initialFocus"]>(undefined);

  const createDialogInitialFocusRef: { current: HTMLElement | null } = {
    current: null,
  };
  const manageDialogDisclosureRef: { current: HTMLElement | null } = {
    current: null,
  };
  const infoDialogDisclosureRef: { current: HTMLElement | null } = {
    current: null,
  };

  const lastItemRef: { current: HTMLElement | null } = { current: null };

  const [lists, setLists] = createSignal(["Future ideas", "My stack"]);
  const [values, setValues] = createSignal({ selectedLists: ["My stack"] });

  const menu = createDisclosure();
  const createDialog = createDisclosure();
  const manageDialog = createDisclosure();
  const infoDialog = createDisclosure();

  const form = Ariakit.createFormStore({ defaultValues: { list: "" } });

  Ariakit.useFormSubmit(form, (state) => {
    setLists((prevLists) => [...prevLists, state.values.list]);
    setValues((prevValues) => ({
      ...prevValues,
      selectedLists: [...prevValues.selectedLists, state.values.list],
    }));

    // When the form is successfully submitted, we hide the create dialog, show
    // the menu and set the initial focus on the menu to be the newly added
    // item.
    createDialog.hide();
    menu.show();
    setMenuInitialFocusRef(lastItemRef);
  });

  return (
    <>
      <Menu
        title="Lists"
        animated
        initialFocus={menuInitialFocusRef()}
        values={values()}
        setValues={({ selectedLists }) => {
          setValues({
            selectedLists: Array.isArray(selectedLists)
              ? selectedLists
              : selectedLists
                ? [selectedLists]
                : [],
          });
        }}
        open={menu.open()}
        setOpen={(open) => {
          menu.setOpen(open);
          if (!open) {
            // Resets the initial focus when the menu is closed so re-opening
            // the menu will focus on the first item.
            setMenuInitialFocusRef(undefined);
          }
        }}
        label={
          <>
            <PlaylistAdd />
            Add to list{" "}
            <span class="badge">{values().selectedLists.length}</span>
          </>
        }
      >
        <div role="presentation" class="scroller">
          <For each={lists()}>
            {(list) => (
              <Ariakit.MenuItemCheckbox
                ref={(element) => {
                  lastItemRef.current = element;
                }}
                name="selectedLists"
                value={list}
                class="menu-item"
              >
                <Ariakit.MenuItemCheck />
                {list}
              </Ariakit.MenuItemCheckbox>
            )}
          </For>
        </div>
        <Ariakit.MenuSeparator class="separator" />
        <Ariakit.MenuItem class="menu-item" onClick={createDialog.show}>
          <Add />
          Create list
        </Ariakit.MenuItem>
      </Menu>

      <Dialog
        title="Create list"
        animated
        open={createDialog.open()}
        onClose={() => {
          createDialog.hide();
          createDialogInitialFocusRef.current = null;
        }}
        initialFocus={createDialogInitialFocusRef}
        autoFocusOnHide={!infoDialog.open() && !manageDialog.open()}
        onUnmount={() => {
          form.reset();
          createDialog.unmount();
        }}
      >
        <Ariakit.Form store={form} class="form">
          <div class="field">
            <Ariakit.FormLabel name={form.names.list}>
              List name
            </Ariakit.FormLabel>
            <Ariakit.FormInput
              name={form.names.list}
              placeholder="Favorites"
              required
            />
            <Ariakit.FormError name={form.names.list} class="error" />
          </div>
          <Ariakit.FormSubmit class="button">Create</Ariakit.FormSubmit>
        </Ariakit.Form>
        <Ariakit.Button
          ref={(element) => {
            manageDialogDisclosureRef.current = element;
          }}
          onClick={manageDialog.show}
          class="button secondary"
        >
          Manage lists
        </Ariakit.Button>
        <Ariakit.DialogDismiss
          ref={(element) => {
            infoDialogDisclosureRef.current = element;
          }}
          onClick={infoDialog.show}
          class="button secondary"
        >
          More information
        </Ariakit.DialogDismiss>
      </Dialog>

      {manageDialog.mounted() && (
        <Dialog
          title="Manage lists"
          animated
          // We delay the backdrop until the dialog behind is fully hidden (that
          // is, the exit animation is complete) so they don't overlap.
          backdrop={!createDialog.mounted()}
          open={manageDialog.open()}
          onClose={() => {
            manageDialog.hide();
            createDialog.show();
            createDialogInitialFocusRef.current =
              manageDialogDisclosureRef.current;
          }}
          onUnmount={manageDialog.unmount}
        >
          <p>
            Lorem ipsum dolor sit amet consectetur adipisicing elit. Officiis et
            officia rerum voluptatem exercitationem omnis laborum? Vero aliquid
            maxime tenetur cum laboriosam perspiciatis cumque molestias
            doloribus nisi, libero vel inventore!
          </p>
        </Dialog>
      )}

      {infoDialog.mounted() && (
        <Dialog
          title="More information"
          animated
          backdrop={!createDialog.mounted()}
          open={infoDialog.open()}
          onClose={() => {
            infoDialog.hide();
            createDialog.show();
            createDialogInitialFocusRef.current =
              infoDialogDisclosureRef.current;
          }}
          onUnmount={infoDialog.unmount}
        >
          <p>
            Lorem ipsum dolor sit amet consectetur adipisicing elit. Officiis et
            officia rerum voluptatem exercitationem omnis laborum? Vero aliquid
            maxime tenetur cum laboriosam perspiciatis cumque molestias
            doloribus nisi, libero vel inventore!
          </p>
        </Dialog>
      )}
    </>
  );
}
