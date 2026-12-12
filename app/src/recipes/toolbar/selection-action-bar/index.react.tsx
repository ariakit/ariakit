import * as ak from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxField,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { FloatingFrame } from "@ariakit/ui/components/floating-frame.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { TextFrame } from "@ariakit/ui/components/text-frame.ariakit.react";
import {
  Toolbar,
  ToolbarItem,
  ToolbarLabel,
  ToolbarSeparator,
  ToolbarSlot,
} from "@ariakit/ui/components/toolbar.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { ArchiveIcon, Trash2Icon, XIcon } from "lucide-react";
import { useRef, useState } from "react";

const allFiles = [
  "Budget 2027.xlsx",
  "Launch plan.pdf",
  "Team photo.jpg",
  "Interview notes.md",
  "Logo final.svg",
  "Roadmap.key",
  "Invoice 0142.pdf",
  "Release notes.md",
];

function getCount(count: number) {
  return count === 1 ? "1 file" : `${count} files`;
}

export default function Example() {
  const [files, setFiles] = useState(allFiles);
  const [checked, setChecked] = useState(["Launch plan.pdf", "Team photo.jpg"]);
  const [message, setMessage] = useState("");
  const firstFileRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLButtonElement>(null);

  // The bar leaves when nothing is checked, and the focus would leave with it,
  // so it moves back to the list first.
  const finish = (remaining: string[], nextMessage: string) => {
    setFiles(remaining);
    setChecked([]);
    setMessage(nextMessage);
    const target = remaining.length ? firstFileRef : restoreRef;
    // The restore button renders with the next state.
    requestAnimationFrame(() => target.current?.focus());
  };

  const remove = (verb: string) => {
    const remaining = files.filter((file) => !checked.includes(file));
    finish(remaining, `${getCount(checked.length)} ${verb}.`);
  };

  const restore = () => {
    setFiles(allFiles);
    setMessage("");
    requestAnimationFrame(() => firstFileRef.current?.focus());
  };

  return (
    <div className="grid w-[28rem] max-w-full gap-2">
      <Frame $border $rounded="2xl" $p={4} className="h-80 overflow-auto">
        <ak.CheckboxProvider value={checked} setValue={setChecked}>
          <CheckboxGroup label="Files">
            <CheckboxList>
              {files.map((file, index) => (
                <CheckboxField
                  key={file}
                  ref={index === 0 ? firstFileRef : undefined}
                  name="files"
                  value={file}
                >
                  {file}
                </CheckboxField>
              ))}
            </CheckboxList>
            {!files.length && (
              <Button ref={restoreRef} onClick={restore} $lightnessPush>
                Restore files
              </Button>
            )}
          </CheckboxGroup>
        </ak.CheckboxProvider>
        {checked.length > 0 && (
          // The bar sticks to the bottom of the list, and the files scroll
          // under it.
          <FloatingFrame
            $p={1}
            $rounded="full"
            className="sticky bottom-0 mx-auto mt-4 w-fit"
          >
            <Toolbar aria-label="Selected files" $size="sm">
              <TextFrame
                $p={1}
                $ink={70}
                className="ps-3 whitespace-nowrap tabular-nums"
              >
                {checked.length} selected
              </TextFrame>
              <ToolbarSeparator />
              <ToolbarItem onClick={() => remove("archived")}>
                <ToolbarSlot>
                  <ArchiveIcon />
                </ToolbarSlot>
                <ToolbarLabel>Archive</ToolbarLabel>
              </ToolbarItem>
              <ToolbarItem $text="danger" onClick={() => remove("deleted")}>
                <ToolbarSlot>
                  <Trash2Icon />
                </ToolbarSlot>
                <ToolbarLabel>Delete</ToolbarLabel>
              </ToolbarItem>
              <ToolbarSeparator />
              <Tooltip text="Clear selection">
                <ToolbarItem
                  aria-label="Clear selection"
                  onClick={() => finish(files, "")}
                >
                  <ToolbarSlot>
                    <XIcon />
                  </ToolbarSlot>
                </ToolbarItem>
              </Tooltip>
            </Toolbar>
          </FloatingFrame>
        )}
      </Frame>
      <p role="status" className="ak-ink-70 min-h-lh text-sm">
        {message}
      </p>
    </div>
  );
}
