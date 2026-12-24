import * as ak from "@ariakit/react";
import { CollectionRenderer } from "@ariakit/react-components/collection/collection-renderer";
import { ComboboxRenderer } from "@ariakit/react-components/combobox/combobox-renderer";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Progress } from "@ariakit/ui/components/progress.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import { popover } from "@ariakit/ui/styles/popover";
import { useState } from "react";

const messages = Array.from({ length: 500 }, (_, index) => ({
  id: `message-${index + 1}`,
  label: `Message ${index + 1}`,
}));

const files = Array.from({ length: 100 }, (_, index) => ({
  id: `file-${index + 1}`,
  label: `File ${index + 1}`,
}));

const comments = Array.from({ length: 50 }, (_, index) => ({
  id: `comment-${index + 1}`,
  label: `Comment ${index + 1}`,
}));

const places = Array.from({ length: 50 }, (_, index) => ({
  id: `place-${index + 1}`,
  label: `Place ${index + 1}`,
}));

const entries = Array.from({ length: 50 }, (_, index) => ({
  id: `entry-${index + 1}`,
  label: `Entry ${index + 1}`,
}));

const tags = ["Bug", "Docs", "Form", "Menu", "Tabs", "Test"].map((label) => ({
  id: `tag-${label.toLowerCase()}`,
  label,
}));

const firstTags = tags.slice(0, 2);

const sizes = ["XS", "S", "M", "L", "XL", "XXL"].map((value) => ({
  id: `size-${value.toLowerCase()}`,
  value,
}));

const firstSizes = sizes.slice(0, 2);

/** A panel above the list, in the same scroll element, opens and closes. */
function Inbox() {
  return (
    <section className="grid content-start gap-2">
      <ak.DisclosureProvider defaultOpen>
        <ak.Disclosure {...button.jsx({ $border: true })}>
          Filters
        </ak.Disclosure>
        {/* Browsers with scroll anchoring would scroll the box when the panel
        opens above the messages in view. */}
        <Frame
          $border
          className="h-80 w-72 overflow-y-auto [overflow-anchor:none]"
          role="region"
          aria-label="Inbox"
          tabIndex={0}
        >
          <ak.DisclosureContent className="h-48">
            <label className="block">
              <input type="checkbox" /> Unread
            </label>
            <label className="block">
              <input type="checkbox" /> With attachments
            </label>
          </ak.DisclosureContent>
          <CollectionRenderer items={messages} itemSize={32} role="list">
            {({ label, ...item }) => (
              <div key={item.id} {...item} role="listitem" className="w-full">
                {label}
              </div>
            )}
          </CollectionRenderer>
        </Frame>
      </ak.DisclosureProvider>
    </section>
  );
}

/**
 * Only 12 pixels of the next file come into view when the progress bar goes
 * away. This is less than the padding of the box.
 */
function Upload() {
  const [uploading, setUploading] = useState(true);
  return (
    <section className="grid content-start gap-2">
      <Button $border onClick={() => setUploading(false)}>
        Finish upload
      </Button>
      <Frame
        $border
        $p={4}
        className="box-content h-71 w-60 overflow-y-auto"
        role="region"
        aria-label="Files"
        tabIndex={0}
      >
        {uploading && <Progress aria-label="Upload" className="h-4" />}
        <CollectionRenderer items={files} overscan={0} role="list">
          {({ label, ...item }) => (
            <div key={item.id} {...item} role="listitem" className="h-8 w-full">
              {label}
            </div>
          )}
        </CollectionRenderer>
      </Frame>
    </section>
  );
}

/**
 * The photo fills the box at first, so the comments start exactly where the
 * view ends.
 */
function Photo() {
  const [height, setHeight] = useState(160);
  return (
    <section className="grid content-start gap-2">
      <label className="grid">
        Photo height
        <input
          type="range"
          max={160}
          value={height}
          onChange={(event) => setHeight(event.target.valueAsNumber)}
        />
      </label>
      <Frame
        $border={16}
        $borderType="border"
        className="box-content h-40 w-60 overflow-y-auto [overflow-anchor:none]"
        role="region"
        aria-label="Photo"
        tabIndex={0}
      >
        <Frame
          $layer="brand"
          role="img"
          aria-label="Beach"
          style={{ height }}
        />
        <CollectionRenderer
          items={comments}
          itemSize={32}
          overscan={0}
          role="list"
        >
          {({ label, ...item }) => (
            <div key={item.id} {...item} role="listitem" className="w-full">
              {label}
            </div>
          )}
        </CollectionRenderer>
      </Frame>
    </section>
  );
}

/**
 * The first two places are in view at first. The next one is rendered too,
 * because of the default overscan.
 */
function Places() {
  const [height, setHeight] = useState(104);
  const [allRendered, setAllRendered] = useState(false);
  return (
    <section className="grid content-start gap-2">
      <Button $border onClick={() => setAllRendered(true)}>
        Prepare to print
      </Button>
      <label className="grid">
        Map height
        <input
          type="range"
          min={8}
          max={104}
          step={16}
          value={height}
          onChange={(event) => setHeight(event.target.valueAsNumber)}
        />
      </label>
      <Frame
        $border
        className="box-content h-40 w-40 overflow-y-auto [overflow-anchor:none]"
        role="region"
        aria-label="Map"
        tabIndex={0}
      >
        <Frame
          $layer="brand"
          role="img"
          aria-label="Lisbon"
          style={{ height }}
        />
        <CollectionRenderer
          items={places}
          itemSize={32}
          overscan={allRendered ? Infinity : undefined}
          role="list"
        >
          {({ label, ...item }) => (
            <div key={item.id} {...item} role="listitem" className="w-full">
              {label}
            </div>
          )}
        </CollectionRenderer>
      </Frame>
    </section>
  );
}

/** The app turns off the render on scroll while the log isn't live. */
function Log() {
  const [live, setLive] = useState(false);
  const [noticeVisible, setNoticeVisible] = useState(true);
  return (
    <section className="grid content-start gap-2">
      <label>
        <input
          type="checkbox"
          checked={live}
          onChange={(event) => setLive(event.target.checked)}
        />{" "}
        Live
      </label>
      <Button $border onClick={() => setNoticeVisible(false)}>
        Hide notice
      </Button>
      <Frame
        $border
        className="box-content h-40 w-40 overflow-y-auto [overflow-anchor:none]"
        role="region"
        aria-label="Log"
        tabIndex={0}
      >
        {noticeVisible && <p className="h-18">Logs are kept for a week.</p>}
        <CollectionRenderer
          items={entries}
          itemSize={32}
          renderOnScroll={live}
          role="list"
        >
          {({ label, ...item }) => (
            <div key={item.id} {...item} role="listitem" className="w-full">
              {label}
            </div>
          )}
        </CollectionRenderer>
      </Frame>
    </section>
  );
}

/** The right edge of the list stays in place when it gets wider. */
function Tags() {
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="grid gap-2" dir="rtl">
      <Button $border onClick={() => setExpanded(true)}>
        Show all 6 tags
      </Button>
      <CollectionRenderer
        items={expanded ? tags : firstTags}
        orientation="horizontal"
        gap={8}
        role="list"
        aria-label="Tags"
        className="h-8"
      >
        {({ label, ...item }) => (
          <div key={item.id} {...item} role="listitem">
            {label}
          </div>
        )}
      </CollectionRenderer>
    </section>
  );
}

/** The popup moves when its list gets wider. */
function Sizes() {
  const [expanded, setExpanded] = useState(false);
  return (
    <section dir="rtl">
      <ak.ComboboxProvider defaultSelectedValue="XS" orientation="horizontal">
        <ak.ComboboxSelectLabel>Size</ak.ComboboxSelectLabel>
        <ak.ComboboxSelect {...button.jsx({ $border: true })} />
        <ak.ComboboxPopover gutter={8} {...popover.jsx()}>
          <Button $border onClick={() => setExpanded(true)}>
            Show all 6 sizes
          </Button>
          <ak.ComboboxList>
            <ComboboxRenderer
              items={expanded ? sizes : firstSizes}
              orientation="horizontal"
              itemSize={48}
              className="h-10"
            >
              {({ value, ...item }) => (
                <ak.ComboboxItem
                  key={item.id}
                  {...item}
                  {...option.jsx({ style: item.style })}
                  value={value}
                />
              )}
            </ComboboxRenderer>
          </ak.ComboboxList>
        </ak.ComboboxPopover>
      </ak.ComboboxProvider>
    </section>
  );
}

export default function Example() {
  return (
    <main className="grid w-full gap-8 p-4">
      <div className="flex gap-4">
        <Inbox />
        <Upload />
        <Photo />
        <Places />
        <Log />
      </div>
      <Tags />
      <Sizes />
    </main>
  );
}
