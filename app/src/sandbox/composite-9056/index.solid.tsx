import * as ak from "@ariakit/solid";
import { CompositeRenderer } from "@ariakit/solid-components/composite/composite-renderer";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxInput,
  comboboxItem,
  comboboxItemCheck,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { createMemo, createSignal, For } from "solid-js";
import { styles } from "../styles.solid.ts";

interface Upload {
  // The client creates this key, so the element stays the same after the
  // upload.
  key: string;
  name: string;
  status: "Uploaded" | "Uploading" | "Failed, retry";
  // The server creates this ID when the upload finishes. The item has a
  // generated ID until then.
  fileId?: string;
}

const initialUploads: Upload[] = [
  { key: "a", name: "invoice.pdf", status: "Uploaded", fileId: "file-101" },
  { key: "b", name: "photo.png", status: "Failed, retry" },
  { key: "c", name: "notes.txt", status: "Uploaded", fileId: "file-102" },
];

// The server creates the IDs, so they arrive after the user presses the key.
function createId(id: string) {
  return new Promise<string>((resolve) => {
    setTimeout(() => resolve(id), 100);
  });
}

/** A menu where an upload receives its file ID when it finishes. */
function UploadsMenu() {
  const [uploads, setUploads] = createSignal(initialUploads);

  const updateUpload = (key: string, changes: Partial<Upload>) => {
    setUploads((uploads) =>
      uploads.map((upload) =>
        upload.key === key ? { ...upload, ...changes } : upload,
      ),
    );
  };

  const retry = async (key: string) => {
    updateUpload(key, { status: "Uploading" });
    const fileId = await createId("file-103");
    updateUpload(key, { status: "Uploaded", fileId });
  };

  return (
    <ak.MenuProvider>
      <ak.MenuButton
        {...styles(popoverDisclosure, { class: "justify-self-start" })}
      >
        Uploads
      </ak.MenuButton>
      <ak.Menu {...styles(popover, { class: "w-80 text-sm" })}>
        <For each={uploads()} keyed={(upload) => upload.key}>
          {(upload) => (
            <ak.MenuItem
              id={upload().fileId}
              hideOnClick={false}
              onClick={() => {
                if (upload().status !== "Failed, retry") return;
                void retry(upload().key);
              }}
              {...styles(option, { class: "flex justify-between" })}
            >
              <span>{upload().name}</span>
              <span>{upload().status}</span>
            </ak.MenuItem>
          )}
        </For>
      </ak.Menu>
    </ak.MenuProvider>
  );
}

interface Label {
  id: string;
  name: string;
}

const newLabelId = "label-new";

const initialLabels: Label[] = [
  { id: "label-1", name: "bug" },
  { id: "label-2", name: "docs" },
  { id: "label-3", name: "feature" },
];

/** A combobox where the option that creates a label becomes that label. */
function LabelsCombobox() {
  const [labels, setLabels] = createSignal(initialLabels);
  const [inputValue, setInputValue] = createSignal("");
  const [selectedNames, setSelectedNames] = createSignal<string[]>([]);
  const [creating, setCreating] = createSignal(false);

  const options = createMemo(() => {
    const name = inputValue();
    const matches = labels().filter((label) => label.name.includes(name));
    if (name && !matches.some((label) => label.name === name)) {
      matches.push({ id: newLabelId, name });
    }

    return matches;
  });

  const createLabel = async (name: string) => {
    setCreating(true);
    const id = await createId(`label-${labels().length + 1}`);
    setLabels((labels) => [...labels, { id, name }]);
    setCreating(false);
  };

  return (
    <section class="grid gap-2">
      <p>Selected labels: {selectedNames().join(", ") || "none"}</p>
      <ak.ComboboxProvider
        inputValue={inputValue()}
        setInputValue={setInputValue}
        selectedValue={selectedNames()}
        setSelectedValue={setSelectedNames}
      >
        <ak.Combobox
          aria-label="Labels"
          placeholder="Find or create a label"
          {...styles(comboboxInput, { class: "w-80" })}
        />
        <ak.ComboboxPopover sameWidth {...styles(comboboxPopover)}>
          <For each={options()} keyed={(label) => label.name}>
            {(label) => (
              <ak.ComboboxItem
                id={label().id}
                value={label().name}
                focusOnHover
                resetValueOnSelect={false}
                onClick={(event) => {
                  if (label().id !== newLabelId) return;
                  // The option stays in the list while the server creates its
                  // label, so ignore it until then.
                  if (creating()) {
                    event.preventDefault();
                    return;
                  }

                  void createLabel(label().name);
                }}
                {...styles(comboboxItem)}
              >
                <ak.ComboboxItemCheck {...styles(comboboxItemCheck)} />
                {label().id === newLabelId
                  ? `Create “${label().name}”`
                  : label().name}
              </ak.ComboboxItem>
            )}
          </For>
        </ak.ComboboxPopover>
      </ak.ComboboxProvider>
    </section>
  );
}

/** A toolbar where the ID of a button follows the action of the button. */
function PlayerToolbar() {
  const [playing, setPlaying] = createSignal(false);

  return (
    <section class="flex gap-6">
      <ak.Toolbar aria-label="Player" class="flex gap-2">
        <ak.ToolbarItem id="player-previous" {...styles(button)}>
          Previous
        </ak.ToolbarItem>
        <ak.ToolbarItem
          id={playing() ? "player-pause" : "player-play"}
          onClick={() => setPlaying(!playing())}
          {...styles(button)}
        >
          {playing() ? "Pause" : "Play"}
        </ak.ToolbarItem>
        <ak.ToolbarItem id="player-next" {...styles(button)}>
          Next
        </ak.ToolbarItem>
      </ak.Toolbar>
      <ak.Button {...styles(button)}>Show queue</ak.Button>
    </section>
  );
}

const messages = [
  "Welcome",
  "Your invoice",
  "Team lunch",
  "Release notes",
  "Travel plans",
  "Weekly report",
];

/** A list where a message is read, and gets another ID, when it is active. */
function Inbox({
  label,
  virtualFocus,
}: {
  label: string;
  virtualFocus: boolean;
}) {
  const [readMessages, setReadMessages] = createSignal<string[]>([]);
  const getId = (message: string, read: boolean) =>
    `${label}-${message}-${read ? "read" : "unread"}`.replaceAll(" ", "-");

  return (
    <ak.CompositeProvider
      orientation="vertical"
      virtualFocus={virtualFocus}
      setActiveId={(id) => {
        const message = messages.find(
          (message) => getId(message, false) === id,
        );
        if (!message) return;
        setReadMessages((messages) => [...messages, message]);
      }}
    >
      <ak.Composite
        role="listbox"
        aria-label={label}
        class="grid h-24 w-80 overflow-auto"
      >
        {messages.map((message) => {
          const read = () => readMessages().includes(message);

          return (
            <ak.CompositeItem
              role="option"
              id={getId(message, read())}
              {...styles(option, { class: "flex justify-between" })}
            >
              <span>{message}</span>
              <span>{read() ? "Read" : "New"}</span>
            </ak.CompositeItem>
          );
        })}
      </ak.Composite>
    </ak.CompositeProvider>
  );
}

const steps = ["Cart", "Shipping", "Payment"];

function StepItem({ step }: { step: string }) {
  const store = ak.useToolbarContext();
  const active = ak.useStoreState(store, (state) => state?.activeId === step);

  return (
    <ak.ToolbarItem id={active() ? "active-step" : step} {...styles(button)}>
      {step}
    </ak.ToolbarItem>
  );
}

/** A toolbar that gives the active item another ID, which makes it inactive. */
function StepsToolbar() {
  return (
    <ak.Toolbar aria-label="Steps" class="flex gap-2">
      {steps.map((step) => (
        <StepItem step={step} />
      ))}
    </ak.Toolbar>
  );
}

const files = Array.from({ length: 12 }, (_, index) => `file-${index + 1}`);

/**
 * A virtualized list that scrolls smoothly. During the scroll, the last file
 * gets a new ID, and then the details of the file before it appear.
 */
function FileList() {
  const [step, setStep] = createSignal(0);
  const items = createMemo(() =>
    files.map((id) => {
      const hasDetails = id === "file-11" && step() === 2;
      return { id, hasDetails, style: { height: hasDetails ? 160 : 40 } };
    }),
  );

  return (
    <ak.CompositeProvider orientation="vertical">
      <ak.Composite
        role="listbox"
        aria-label="Files"
        class="h-40 w-80 overflow-auto scroll-smooth"
        onScroll={() => setStep((step) => Math.min(step + 1, 2))}
      >
        <CompositeRenderer items={items()} overscan={files.length}>
          {(item) => (
            <ak.CompositeItem
              id={item.id === "file-12" && step() ? "file-uploaded" : item.id}
              role="option"
              ref={item.ref}
              aria-posinset={item["aria-posinset"]}
              aria-setsize={item["aria-setsize"]}
              {...styles(option, { class: "grid" })}
              style={item.style}
            >
              <span>{item.id}</span>
              {item.hasDetails && <span>Uploaded today</span>}
            </ak.CompositeItem>
          )}
        </CompositeRenderer>
      </ak.Composite>
    </ak.CompositeProvider>
  );
}

// Reproduces https://github.com/ariakit/ariakit/issues/9056: the ID of an item
// changes while the item is active, and its element stays mounted.
export default function Example() {
  const [stepsVisible, setStepsVisible] = createSignal(false);
  const [filesVisible, setFilesVisible] = createSignal(false);

  return (
    <main class="grid gap-6 p-8">
      <UploadsMenu />
      <LabelsCombobox />
      <PlayerToolbar />
      <Inbox label="Inbox" virtualFocus={false} />
      <Inbox label="Inbox with virtual focus" virtualFocus />
      <ak.Button
        onClick={() => setStepsVisible(true)}
        {...styles(button, { class: "justify-self-start" })}
      >
        Show steps
      </ak.Button>
      {stepsVisible() && <StepsToolbar />}
      <ak.Button
        onClick={() => setFilesVisible(true)}
        {...styles(button, { class: "justify-self-start" })}
      >
        Show files
      </ak.Button>
      {filesVisible() && <FileList />}
    </main>
  );
}
