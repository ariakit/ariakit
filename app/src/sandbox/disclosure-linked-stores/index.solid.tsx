import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function CloseMessage() {
  const store = ak.useDisclosureContext();

  return (
    <ak.Button {...styles(button)} onClick={store?.hide}>
      Close message
    </ak.Button>
  );
}

function Messages() {
  const first = ak.createDisclosureStore();
  const second = ak.createDisclosureStore({ defaultOpen: true });
  const [next, setNext] = createSignal(false);
  const [pinned, setPinned] = createSignal(false);
  const selected = () => (next() ? second : first);

  const summary = ak.createDisclosureStore({
    get disclosure() {
      return selected();
    },
  });

  const child = ak.createDisclosureStore({
    get store() {
      return summary;
    },
  });

  return (
    <section aria-label="Messages">
      <ak.Button {...styles(button)} onClick={() => setNext(!next())}>
        Switch message
      </ak.Button>
      <ak.Disclosure {...styles(button)} store={selected()}>
        Message
      </ak.Disclosure>
      <ak.DisclosureContent
        store={selected()}
        id={pinned() ? "pinned" : "current"}
      >
        <ak.Button {...styles(button)} onClick={() => setPinned(true)}>
          Pin message
        </ak.Button>
        <CloseMessage />
      </ak.DisclosureContent>
      <ak.Disclosure {...styles(button)} store={summary}>
        Summary
      </ak.Disclosure>
      <ak.DisclosureContent store={child} id="summary">
        Message summary
      </ak.DisclosureContent>
    </section>
  );
}

function Folder(props: { name: string; linked?: boolean }) {
  const inbox = ak.createDisclosureStore();
  const archive = ak.createDisclosureStore({ defaultOpen: true });
  const [archived, setArchived] = createSignal(false);
  const folder = () => (archived() ? archive : inbox);

  return (
    <section aria-label={props.name}>
      <ak.Button {...styles(button)} onClick={() => setArchived(!archived())}>
        Switch folder
      </ak.Button>
      <ak.DisclosureProvider
        store={folder()}
        disclosure={props.linked ? folder() : undefined}
      >
        <ak.Disclosure {...styles(button)}>Details</ak.Disclosure>
        <ak.DisclosureContent>
          {archived() ? "Archive" : "Inbox"}
        </ak.DisclosureContent>
      </ak.DisclosureProvider>
    </section>
  );
}

export default function Example() {
  return (
    <div class="grid gap-4">
      <Messages />
      <Folder name="Folders" />
      <Folder name="Linked folders" linked />
    </div>
  );
}
