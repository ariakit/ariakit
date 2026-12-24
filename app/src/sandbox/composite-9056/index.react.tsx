import * as ak from "@ariakit/react";
import { CompositeRenderer } from "@ariakit/react-components/composite/composite-renderer";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxInput,
  comboboxItem,
  comboboxItemCheck,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { useState } from "react";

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
  const [uploads, setUploads] = useState(initialUploads);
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
        {...popoverDisclosure.jsx({ className: "justify-self-start" })}
      >
        Uploads
      </ak.MenuButton>
      <ak.Menu {...popover.jsx({ className: "w-80 text-sm" })}>
        {uploads.map((upload) => (
          <ak.MenuItem
            key={upload.key}
            id={upload.fileId}
            hideOnClick={false}
            onClick={() => {
              if (upload.status !== "Failed, retry") return;
              void retry(upload.key);
            }}
            {...option.jsx({ className: "flex justify-between" })}
          >
            <span>{upload.name}</span>
            <span>{upload.status}</span>
          </ak.MenuItem>
        ))}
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
  const [labels, setLabels] = useState(initialLabels);
  const [inputValue, setInputValue] = useState("");
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const options = labels.filter((label) => label.name.includes(inputValue));
  if (inputValue && !labels.some((label) => label.name === inputValue)) {
    options.push({ id: newLabelId, name: inputValue });
  }
  const createLabel = async (name: string) => {
    setCreating(true);
    const id = await createId(`label-${labels.length + 1}`);
    setLabels((labels) => [...labels, { id, name }]);
    setCreating(false);
  };
  return (
    <section className="grid gap-2">
      <p>Selected labels: {selectedNames.join(", ") || "none"}</p>
      <ak.ComboboxProvider
        inputValue={inputValue}
        setInputValue={setInputValue}
        selectedValue={selectedNames}
        setSelectedValue={setSelectedNames}
      >
        <ak.Combobox
          aria-label="Labels"
          placeholder="Find or create a label"
          {...comboboxInput.jsx({ className: "w-80" })}
        />
        <ak.ComboboxPopover sameWidth {...comboboxPopover.jsx()}>
          {options.map((label) => (
            <ak.ComboboxItem
              key={label.name}
              id={label.id}
              value={label.name}
              focusOnHover
              resetValueOnSelect={false}
              onClick={(event) => {
                if (label.id !== newLabelId) return;
                // The option stays in the list while the server creates its
                // label, so ignore it until then.
                if (creating) {
                  event.preventDefault();
                  return;
                }
                void createLabel(label.name);
              }}
              {...comboboxItem.jsx()}
            >
              <ak.ComboboxItemCheck {...comboboxItemCheck.jsx()} />
              {label.id === newLabelId ? `Create “${label.name}”` : label.name}
            </ak.ComboboxItem>
          ))}
        </ak.ComboboxPopover>
      </ak.ComboboxProvider>
    </section>
  );
}

/** A toolbar where the ID of a button follows the action of the button. */
function PlayerToolbar() {
  const [playing, setPlaying] = useState(false);
  return (
    <section className="flex gap-6">
      <ak.Toolbar aria-label="Player" className="flex gap-2">
        <ak.ToolbarItem id="player-previous" {...button.jsx()}>
          Previous
        </ak.ToolbarItem>
        <ak.ToolbarItem
          id={playing ? "player-pause" : "player-play"}
          onClick={() => setPlaying(!playing)}
          {...button.jsx()}
        >
          {playing ? "Pause" : "Play"}
        </ak.ToolbarItem>
        <ak.ToolbarItem id="player-next" {...button.jsx()}>
          Next
        </ak.ToolbarItem>
      </ak.Toolbar>
      <ak.Button {...button.jsx()}>Show queue</ak.Button>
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
  const [readMessages, setReadMessages] = useState<string[]>([]);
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
        className="grid h-24 w-80 overflow-auto"
      >
        {messages.map((message) => {
          const read = readMessages.includes(message);
          return (
            <ak.CompositeItem
              key={message}
              role="option"
              id={getId(message, read)}
              {...option.jsx({ className: "flex justify-between" })}
            >
              <span>{message}</span>
              <span>{read ? "Read" : "New"}</span>
            </ak.CompositeItem>
          );
        })}
      </ak.Composite>
    </ak.CompositeProvider>
  );
}

/** A button that gets a file ID when its upload finishes. */
function AttachButton() {
  const [fileId, setFileId] = useState<string>();
  return (
    <ak.ToolbarItem
      id={fileId ?? "attach-local"}
      onClick={async () => setFileId(await createId("attach-104"))}
      {...button.jsx()}
    >
      {fileId ? "Attached" : "Attach"}
    </ak.ToolbarItem>
  );
}

const messageToolIds = ["attach-local", "send"];

/** A toolbar where only the items that the app knows can be active. */
function MessageToolbar() {
  const [activeId, setActiveId] = useState<string | null | undefined>("send");
  return (
    <ak.ToolbarProvider
      activeId={activeId}
      setActiveId={(id) => {
        if (id && !messageToolIds.includes(id)) return;
        setActiveId(id);
      }}
    >
      <ak.Toolbar aria-label="Message" className="flex gap-2">
        <AttachButton />
        <ak.ToolbarItem id="send" {...button.jsx()}>
          Send
        </ak.ToolbarItem>
      </ak.Toolbar>
    </ak.ToolbarProvider>
  );
}

const files = Array.from({ length: 12 }, (_, index) => `file-${index + 1}`);

/**
 * A virtualized list that scrolls smoothly. During the scroll, the last file
 * gets two new IDs, and the details of the file before it appear.
 */
function FileList() {
  const [step, setStep] = useState(0);
  const showDetails = step === 2;
  const items = files.map((id) => {
    const hasDetails = id === "file-11" && showDetails;
    return { id, hasDetails, style: { height: hasDetails ? 160 : 40 } };
  });
  return (
    <ak.CompositeProvider orientation="vertical">
      <ak.Composite
        role="listbox"
        aria-label="Files"
        className="h-40 w-80 overflow-auto scroll-smooth"
        onScroll={() => setStep((step) => Math.min(step + 1, 2))}
      >
        <CompositeRenderer items={items} overscan={files.length}>
          {({ id, hasDetails, ...item }) => (
            <ak.CompositeItem
              key={id}
              id={id === "file-12" && step ? `${id}-${step}` : id}
              role="option"
              {...item}
              {...option.jsx({ className: "grid", style: item.style })}
            >
              <span>{id}</span>
              {hasDetails && <span>Uploaded today</span>}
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
  const [filesVisible, setFilesVisible] = useState(false);
  return (
    <main className="grid gap-6 p-8">
      <UploadsMenu />
      <LabelsCombobox />
      <PlayerToolbar />
      <Inbox label="Inbox" virtualFocus={false} />
      <Inbox label="Inbox with virtual focus" virtualFocus />
      <MessageToolbar />
      <ak.Button
        onClick={() => setFilesVisible(true)}
        {...button.jsx({ className: "justify-self-start" })}
      >
        Show files
      </ak.Button>
      {filesVisible && <FileList />}
    </main>
  );
}
