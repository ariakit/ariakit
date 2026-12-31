import * as Ariakit from "@ariakit/solid";
import { useDisclosure } from "@ariakit/solid-components/disclosure/disclosure";
import { useDisclosureContent } from "@ariakit/solid-components/disclosure/disclosure-content";
import { button } from "@ariakit/ui/styles/button";
import { createSignal, merge, omit } from "solid-js";
import { styles } from "../styles.solid.ts";

function RestrictedAnswer() {
  const [open, setOpen] = createSignal(false);
  const [requests, setRequests] = createSignal(0);
  const [mounted, setMounted] = createSignal(false);

  return (
    <Ariakit.DisclosureProvider
      open={open()}
      setOpen={() => setRequests((count) => count + 1)}
      animated={false}
    >
      <Ariakit.Disclosure {...styles(button)}>Show answer</Ariakit.Disclosure>
      <output aria-label="Requests">{requests()}</output>
      <Ariakit.Button {...styles(button)} onClick={() => setOpen(true)}>
        Grant access
      </Ariakit.Button>
      <Ariakit.DisclosureContent role="region" aria-label="Answer">
        <Ariakit.DisclosureProvider setMounted={setMounted} animated={false}>
          <Ariakit.Disclosure {...styles(button)}>Sources</Ariakit.Disclosure>
          <Ariakit.DisclosureContent unmountOnHide>
            Field guide
          </Ariakit.DisclosureContent>
        </Ariakit.DisclosureProvider>
        <output>{mounted() ? "Sources loaded" : "Sources offline"}</output>
      </Ariakit.DisclosureContent>
    </Ariakit.DisclosureProvider>
  );
}

function Shortcuts() {
  const store = Ariakit.createDisclosureStore();
  const open = Ariakit.useStoreState(store, "open");
  const [editing, setEditing] = createSignal(true);
  const [pinned, setPinned] = createSignal(true);
  const [visible, setVisible] = createSignal(true);
  const [message, setMessage] = createSignal("");

  const shortcut = useDisclosure({
    store,
    onClick(event) {
      if (!editing()) return;
      event.preventDefault();
      setMessage("Finish editing first");
    },
    toggleOnClick() {
      setMessage(open() ? "Use Notes to close" : "Notes opened");
      return !open();
    },
  });

  const trigger = useDisclosure(merge(omit(shortcut, "disabled"), { store }));
  const content = useDisclosureContent({ store, id: "notes" });

  return (
    <div>
      <Ariakit.Disclosure store={store} {...styles(button)}>
        Notes
      </Ariakit.Disclosure>
      {pinned() && (
        <Ariakit.Role.button {...trigger} {...styles(button)}>
          Show notes
        </Ariakit.Role.button>
      )}
      <Ariakit.Button {...styles(button)} onClick={() => setEditing(false)}>
        Finish editing
      </Ariakit.Button>
      <Ariakit.Button {...styles(button)} onClick={() => setPinned(false)}>
        Unpin shortcut
      </Ariakit.Button>
      <Ariakit.Button
        {...styles(button)}
        onClick={() => setVisible(!visible())}
      >
        Toggle sidebar
      </Ariakit.Button>
      <output aria-label="Shortcut">{message()}</output>
      {visible() && <Ariakit.Role {...content}>Personal notes</Ariakit.Role>}
    </div>
  );
}

export default function Example() {
  return (
    <div class="grid gap-4">
      <Ariakit.DisclosureProvider>
        <Ariakit.Disclosure>What are vegetables?</Ariakit.Disclosure>
        <Ariakit.DisclosureContent>
          Vegetables are parts of plants.
        </Ariakit.DisclosureContent>
      </Ariakit.DisclosureProvider>
      <RestrictedAnswer />
      <Shortcuts />
    </div>
  );
}
