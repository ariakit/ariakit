import * as ak from "@ariakit/react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { OptionLabel } from "@ariakit/ui/components/option.ariakit.react";
import {
  Toolbar,
  ToolbarItem,
  ToolbarLabel,
  ToolbarSlot,
  ToolbarToggle,
} from "@ariakit/ui/components/toolbar.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { option } from "@ariakit/ui/styles/option";
import { popover } from "@ariakit/ui/styles/popover";
import {
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  GlobeIcon,
  PaperclipIcon,
} from "lucide-react";
import type { KeyboardEvent } from "react";
import { useRef, useState } from "react";

const models = ["Auto", "Fast", "Thorough"];

interface Message {
  id: number;
  text: string;
  details: string;
}

export default function Example() {
  const [text, setText] = useState("");
  const [search, setSearch] = useState(false);
  const [model, setModel] = useState("Auto");
  const [files, setFiles] = useState<string[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const empty = !text.trim();

  const send = () => {
    if (empty) return;
    const details = [model, search && "search on", ...files]
      .filter(Boolean)
      .join(" · ");
    setMessages((current) => [
      ...current,
      { id: current.length, text: text.trim(), details },
    ]);
    setText("");
    setFiles([]);
  };

  // Enter sends, and Shift+Enter adds a line. An Enter that confirms the text
  // of an input method doesn't send.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter") return;
    if (event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;
    // Safari can send the confirming Enter after the composition ends.
    if (event.keyCode === 229) return;
    event.preventDefault();
    send();
  };

  return (
    <div className="grid w-[32rem] max-w-full gap-3">
      <ul aria-label="Messages" className="grid justify-items-end gap-2">
        {messages.map((message) => (
          <Frame
            key={message.id}
            render={<li />}
            $layer
            $darken={0.5}
            $rounded="2xl"
            $p={3}
            className="grid max-w-[80%] gap-1 text-sm"
          >
            {/* The lines from Shift+Enter stay in the message. */}
            <span className="whitespace-pre-wrap">{message.text}</span>
            <span className="ak-ink-70 text-xs">{message.details}</span>
          </Frame>
        ))}
      </ul>
      <Frame $border $rounded="2xl" $p={2} className="grid gap-1">
        <textarea
          aria-label="Message"
          placeholder="Ask anything"
          rows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          className="resize-none bg-transparent p-2 text-sm outline-none"
        />
        {files.length > 0 && (
          <p className="ak-ink-70 px-2 text-xs">Attached: {files.join(", ")}</p>
        )}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            const list = event.target.files ?? [];
            const names = Array.from(list, (file) => file.name);
            setFiles((current) => [...current, ...names]);
            event.target.value = "";
          }}
        />
        <Toolbar aria-label="Message options" $size="sm">
          <Tooltip text="Attach files">
            <ToolbarItem
              aria-label="Attach files"
              onClick={() => fileInputRef.current?.click()}
            >
              <ToolbarSlot>
                <PaperclipIcon />
              </ToolbarSlot>
            </ToolbarItem>
          </Tooltip>
          {/* A labeled toggle keeps its name, and the label turns heavier
              while it's pressed without changing its width. */}
          <ToolbarToggle pressed={search} setPressed={setSearch}>
            <ToolbarSlot>
              <GlobeIcon />
            </ToolbarSlot>
            <ToolbarLabel text="Search" />
          </ToolbarToggle>
          <ak.MenuProvider
            values={{ model }}
            setValues={(values) => {
              if (typeof values.model !== "string") return;
              setModel(values.model);
            }}
          >
            {/* The automatic start margin pushes this item and the ones after
                it to the end of the toolbar. */}
            <ToolbarItem
              aria-label={`Model: ${model}`}
              render={<ak.MenuButton />}
              className="ms-auto"
            >
              <ToolbarLabel>{model}</ToolbarLabel>
              <ToolbarSlot>
                <ChevronDownIcon />
              </ToolbarSlot>
            </ToolbarItem>
            <ak.Menu
              portal
              gutter={8}
              {...popover.jsx({
                $p: 1,
                $rounded: "xl",
                // The menu is at least as wide as the item that opens it.
                className: "min-w-(--popover-anchor-width) text-sm",
              })}
            >
              {models.map((item) => (
                <ak.MenuItemRadio
                  key={item}
                  name="model"
                  value={item}
                  {...option.jsx()}
                >
                  <OptionLabel>{item}</OptionLabel>
                  <ak.MenuItemCheck className="ms-auto">
                    <CheckIcon className="size-4" />
                  </ak.MenuItemCheck>
                </ak.MenuItemRadio>
              ))}
            </ak.Menu>
          </ak.MenuProvider>
          {/* An empty field disables Send, which stays in the arrow key order
              so that its tooltip still says what it does. */}
          <Tooltip text={empty ? "Type a message to send" : "Send"}>
            <ToolbarItem
              aria-label="Send"
              disabled={empty}
              accessibleWhenDisabled
              onClick={send}
              $layer="brand"
            >
              <ToolbarSlot>
                <ArrowUpIcon />
              </ToolbarSlot>
            </ToolbarItem>
          </Tooltip>
        </Toolbar>
      </Frame>
    </div>
  );
}
