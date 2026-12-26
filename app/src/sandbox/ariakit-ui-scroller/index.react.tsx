/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Dialog,
  DialogDisclosure,
  DialogHeading,
  DialogProvider,
  DialogScroller,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  Popover,
  PopoverDisclosure,
  PopoverProvider,
  PopoverScroller,
} from "@ariakit/ui/components/popover.ariakit.react";
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";
import type { ScrollerProps } from "@ariakit/ui/components/scroller.ariakit.react";
import { useEffect, useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

const notes = [
  "The deploy to production finished without errors.",
  "The theme panel now remembers its width.",
  "The build cache was cleared at midnight.",
  "A review was requested on the documentation change.",
  "All tests passed on the release branch.",
  "The search index was rebuilt.",
  "The error rate is back to normal.",
  "The weekly backup was copied to the second region.",
];

function Notes({ count = notes.length }: { count?: number }) {
  return (
    <div className="grid gap-2">
      {notes.slice(0, count).map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  );
}

const areaProps: ScrollerProps = { $maxHeight: "8rem", $p: 2, $rounded: "lg" };

// The content changes between text, text that fits, and text with a link that
// can hide, so the area comes and goes from the tab order.
function ChangingContent() {
  const [count, setCount] = useState(notes.length);
  const [link, setLink] = useState<"none" | "shown" | "invisible">("none");
  return (
    <Example
      title="Changing content"
      description="The area is a named tab stop only while its text overflows. A link that people can reach takes the stop away."
      code={`<Scroller aria-label="Notes" $maxHeight="8rem">{notes}</Scroller>`}
      stretch
    >
      <Button $border className="self-start">
        Before the area
      </Button>
      <Scroller {...areaProps} aria-label="Changing notes" className="w-full">
        <Notes count={count} />
        {link !== "none" && (
          <Link
            href="#archive"
            tabIndex={0}
            className={link === "invisible" ? "invisible" : undefined}
          >
            Open the archive
          </Link>
        )}
      </Scroller>
      <div className="flex flex-wrap gap-2">
        <Button
          $border
          onClick={() => setCount(count === 1 ? notes.length : 1)}
        >
          {count === 1 ? "Show all notes" : "Show one note"}
        </Button>
        <Button
          $border
          onClick={() => setLink(link === "none" ? "shown" : "none")}
        >
          {link === "none" ? "Add a link" : "Remove the link"}
        </Button>
        <Button $border onClick={() => setLink("invisible")}>
          Make the link invisible
        </Button>
      </div>
    </Example>
  );
}

// The notes drop to one while the area has focus, as when a filter applies
// after a delay.
function ContentThatShrinks() {
  const [count, setCount] = useState(notes.length);
  return (
    <Example
      title="Content that shrinks"
      description="Press F while the area has focus. Its content then fits, and the area keeps focus until it moves."
      code={`<Scroller aria-label="Notes" onKeyDown={onKeyDown}>{notes}</Scroller>`}
      stretch
    >
      <Scroller
        {...areaProps}
        aria-label="Notes that a key filters"
        className="w-full"
        onKeyDown={(event) => {
          if (event.key !== "f") return;
          setCount(1);
        }}
      >
        <Notes count={count} />
      </Scroller>
      <Button $border className="self-start">
        After the area
      </Button>
    </Example>
  );
}

function HiddenArea() {
  const [open, setOpen] = useState(false);
  return (
    <Example
      title="Hidden at first"
      description="The area becomes a tab stop once it shows."
      code={`<div hidden><Scroller aria-label="Release notes" /></div>`}
      stretch
    >
      <Button
        $border
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="self-start"
      >
        Release notes
      </Button>
      <div hidden={!open} className="w-full">
        <Scroller {...areaProps} aria-label="Release notes">
          <Notes />
        </Scroller>
      </div>
    </Example>
  );
}

// The page behind a modal dialog is inert, so nothing in the area is a tab stop
// while its content changes.
function BehindDialog() {
  const [count, setCount] = useState(2);
  return (
    <Example
      title="Behind a dialog"
      description="The notes change while the dialog makes the page inert. The link is still the only tab stop after it closes."
      code={`<Scroller aria-label="Notes"><Link href="#archive" /></Scroller>`}
      stretch
    >
      <DialogProvider>
        <DialogDisclosure $border className="self-start">
          Sync the notes
        </DialogDisclosure>
        <Scroller {...areaProps} aria-label="Synced notes">
          <Link href="#synced" tabIndex={0}>
            Open the synced notes
          </Link>
          <Notes count={count} />
          <Notes />
        </Scroller>
        <Dialog aria-label="Sync" className="text-sm">
          <Button $border onClick={() => setCount(count + 1)}>
            Load a note
          </Button>
        </Dialog>
      </DialogProvider>
    </Example>
  );
}

function Popups() {
  return (
    <Example
      title="Popups"
      description="The text of a popup is its first tab stop, with the name of the popup unless it has its own."
      code={`<Dialog><DialogHeading>Terms</DialogHeading><DialogScroller>{notes}</DialogScroller></Dialog>`}
      stretch
    >
      <DialogProvider>
        <DialogDisclosure $border className="self-start">
          Read the terms
        </DialogDisclosure>
        <Dialog className="flex max-h-60 flex-col gap-2 text-sm">
          <DialogHeading>Terms</DialogHeading>
          <DialogScroller>
            <Notes />
          </DialogScroller>
        </Dialog>
      </DialogProvider>
      <DialogProvider>
        <DialogDisclosure $border className="self-start">
          Read the policy
        </DialogDisclosure>
        <Dialog
          aria-label="Policy"
          unmountOnHide
          className="flex max-h-60 flex-col text-sm"
        >
          {/* The provider of another dialog doesn't change the name. */}
          <DialogProvider>
            <DialogScroller>
              <Notes />
            </DialogScroller>
            <Dialog aria-label="Policy of a partner" />
          </DialogProvider>
        </Dialog>
      </DialogProvider>
      <DialogProvider>
        <DialogDisclosure $border className="self-start">
          Read the credits
        </DialogDisclosure>
        <Dialog aria-label="Credits" className="text-sm">
          <Scroller aria-label="Credits list" $maxHeight="8rem">
            <Notes />
          </Scroller>
        </Dialog>
      </DialogProvider>
      <PopoverProvider>
        <PopoverDisclosure $border className="self-start">
          Read the summary
        </PopoverDisclosure>
        <Popover
          aria-label="Summary"
          className="flex max-h-40 max-w-60 flex-col text-sm"
        >
          <PopoverScroller>
            <Notes />
          </PopoverScroller>
        </Popover>
      </PopoverProvider>
    </Example>
  );
}

// The border and the classic scrollbar must keep their color at the ends.
function Fades() {
  const className = "w-full border-3 border-danger";
  return (
    <Example
      title="Fades"
      description="The fades leave the border alone, on each axis and in right-to-left text. Text that fits has none."
      code={`<Scroller $scrollAxis="both" $scrollFade>{notes}</Scroller>`}
      stretch
    >
      <Scroller
        {...areaProps}
        $scrollFade
        aria-label="Fading notes"
        className={className}
      >
        <Notes />
      </Scroller>
      <Scroller
        $p={2}
        $scrollFade
        aria-label="Fading note that fits"
        className={className}
      >
        <Notes count={1} />
      </Scroller>
      <Scroller
        $scrollAxis="x"
        $scrollFade
        $p={2}
        aria-label="Fading line"
        className={className}
      >
        <p className="w-max">{notes.join(" ")}</p>
      </Scroller>
      <div dir="rtl" className="w-full">
        <Scroller
          $scrollAxis="x"
          $scrollFade
          $p={2}
          aria-label="Fading line from the right"
          className={className}
        >
          <p className="w-max">{notes.join(" ")}</p>
        </Scroller>
      </div>
      <Scroller
        {...areaProps}
        $scrollAxis="both"
        $scrollFade
        aria-label="Fading board"
        className={className}
      >
        <div className="w-max">
          <Notes />
          <Notes />
        </div>
      </Scroller>
    </Example>
  );
}

function Scrollbars() {
  return (
    <Example
      title="Scrollbars"
      description="The default scrollbar, a thin one, and none."
      code={`<Scroller $scrollbar="thin">{notes}</Scroller>`}
      stretch
    >
      <Scroller {...areaProps} aria-label="Default scrollbar">
        <Notes />
      </Scroller>
      <Scroller {...areaProps} $scrollbar="thin" aria-label="Thin scrollbar">
        <Notes />
      </Scroller>
      <Scroller
        {...areaProps}
        $scrollbar={false}
        $scrollFade
        aria-label="No scrollbar"
      >
        <Notes />
      </Scroller>
    </Example>
  );
}

// A picture with no width or height takes its space only once it loads, with no
// change in the log.
const pictureUrl = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="160"><rect width="80" height="160" fill="gray"/></svg>')}`;

interface Entry {
  id: number;
  text: string;
  picture?: boolean;
}

function ChatLog({ axis }: { axis?: "x" }) {
  // The ids keep the element of each entry when the oldest one goes away.
  const [messages, setMessages] = useState<Entry[]>(() =>
    notes.slice(0, 6).map((text, index) => ({ id: index + 1, text })),
  );
  const [streaming, setStreaming] = useState(false);
  // Words arrive in every frame, as in a streamed answer.
  useEffect(() => {
    if (!streaming) return;
    let frame = 0;
    const addWord = () => {
      setMessages((current) =>
        current.map((message, index) =>
          index === current.length - 1
            ? { ...message, text: `${message.text} word` }
            : message,
        ),
      );
      frame = requestAnimationFrame(addWord);
    };
    frame = requestAnimationFrame(addWord);
    return () => cancelAnimationFrame(frame);
  }, [streaming]);
  const nextId = (messages.at(-1)?.id ?? 0) + 1;
  const nextMessage = { id: nextId, text: `Entry ${nextId} arrived.` };
  const [tall, setTall] = useState(false);
  const [hidden, setHidden] = useState(false);
  const name = axis ? "Timeline" : "Messages";
  const itemClassName = axis ? "w-40 flex-none" : undefined;
  return (
    <Example
      title={name}
      description="The log stays at its end while entries arrive and grow. Scroll away to read, and it lets go."
      code={`<Scroller role="log" aria-label="Messages" stickToEnd>{messages}</Scroller>`}
      stretch
    >
      <div className="group/log relative w-full" hidden={hidden}>
        <Scroller
          role="log"
          aria-label={name}
          stickToEnd
          $scrollAxis={axis}
          $p={2}
          className={axis ? "flex gap-2" : tall ? "h-52" : "h-32"}
        >
          {messages.map(({ id, text, picture }) => (
            <p key={id} className={itemClassName}>
              {text}
              {picture && <img src={pictureUrl} alt="Chart" />}
            </p>
          ))}
        </Scroller>
        <p className="group-has-data-at-end/log:hidden">Newer entries below</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button $border onClick={() => setMessages([...messages, nextMessage])}>
          Add an entry
        </Button>
        <Button
          $border
          onClick={() => {
            const last = messages.at(-1);
            if (!last) return;
            const text = `${last.text} ${notes.join(" ")}`;
            setMessages([...messages.slice(0, -1), { ...last, text }]);
          }}
        >
          Grow the last entry
        </Button>
        <Button
          $border
          onClick={() => setMessages([...messages.slice(1), nextMessage])}
        >
          Replace the oldest entry
        </Button>
        <Button
          $border
          onClick={() =>
            setMessages([...messages, { ...nextMessage, picture: true }])
          }
        >
          Add a picture
        </Button>
        <Button $border onClick={() => setStreaming(!streaming)}>
          {streaming ? "Stop the stream" : "Stream words"}
        </Button>
        <Button $border onClick={() => setMessages(messages.slice(0, 1))}>
          Clear the log
        </Button>
        <Button $border onClick={() => setTall(!tall)}>
          Resize the log
        </Button>
        <Button $border onClick={() => setHidden(!hidden)}>
          {hidden ? "Show the log" : "Hide the log"}
        </Button>
      </div>
    </Example>
  );
}

export default function ScrollerExamples() {
  return (
    <ExampleGrid className="text-sm">
      <ChangingContent />
      <ContentThatShrinks />
      <HiddenArea />
      <BehindDialog />
      <Popups />
      <Fades />
      <Scrollbars />
      <ChatLog />
      <ChatLog axis="x" />
    </ExampleGrid>
  );
}
