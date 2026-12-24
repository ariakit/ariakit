import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxInput,
  comboboxItem,
  comboboxItemCheck,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { useEffect, useId, useRef, useState } from "react";

// TODO: Remove when https://github.com/ariakit/ariakit/issues/9056 is fixed.
// The generated ID makes the first ID known, so the hook also covers an item
// that gets an ID later.
function useActiveItemId(idProp?: string) {
  const store = ak.useCompositeContext();
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const wasActiveRef = useRef(false);
  useEffect(() => {
    if (!store) return;
    // All cleanups run before the next effects, so other items that change
    // their IDs at the same time don't affect this value.
    if (wasActiveRef.current) {
      store.setActiveId(id);
    }
    return () => {
      wasActiveRef.current = store.getState().activeId === id;
    };
  }, [store, id]);
  return id;
}

function MenuItem(props: ak.MenuItemProps) {
  const id = useActiveItemId(props.id);
  return <ak.MenuItem {...props} id={id} />;
}

function ComboboxItem(props: ak.ComboboxItemProps) {
  const id = useActiveItemId(props.id);
  return <ak.ComboboxItem {...props} id={id} />;
}

function ToolbarItem(props: ak.ToolbarItemProps) {
  const id = useActiveItemId(props.id);
  return <ak.ToolbarItem {...props} id={id} />;
}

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

function uploadFile() {
  return new Promise<string>((resolve) => {
    setTimeout(() => resolve("file-103"), 100);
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
    const fileId = await uploadFile();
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
          <MenuItem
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
          </MenuItem>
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
  const options = labels.filter((label) => label.name.includes(inputValue));
  if (inputValue && !labels.some((label) => label.name === inputValue)) {
    options.push({ id: newLabelId, name: inputValue });
  }
  const createLabel = (name: string) => {
    setLabels([...labels, { id: `label-${labels.length + 1}`, name }]);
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
            <ComboboxItem
              key={label.name}
              id={label.id}
              value={label.name}
              resetValueOnSelect={false}
              onClick={() => {
                if (label.id !== newLabelId) return;
                createLabel(label.name);
              }}
              {...comboboxItem.jsx()}
            >
              <ak.ComboboxItemCheck {...comboboxItemCheck.jsx()} />
              {label.id === newLabelId ? `Create “${label.name}”` : label.name}
            </ComboboxItem>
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
        <ToolbarItem id="player-previous" {...button.jsx()}>
          Previous
        </ToolbarItem>
        <ToolbarItem
          id={playing ? "player-pause" : "player-play"}
          onClick={() => setPlaying(!playing)}
          {...button.jsx()}
        >
          {playing ? "Pause" : "Play"}
        </ToolbarItem>
        <ToolbarItem id="player-next" {...button.jsx()}>
          Next
        </ToolbarItem>
      </ak.Toolbar>
      <ak.Button {...button.jsx()}>Show queue</ak.Button>
    </section>
  );
}

// Reproduces https://github.com/ariakit/ariakit/issues/9056: the ID of an item
// changes while the item is active, and its element stays mounted.
export default function Example() {
  return (
    <main className="grid gap-6 p-8">
      <UploadsMenu />
      <LabelsCombobox />
      <PlayerToolbar />
    </main>
  );
}
