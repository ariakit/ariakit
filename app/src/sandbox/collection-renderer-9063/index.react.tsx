import * as ak from "@ariakit/react";
import { CollectionRenderer } from "@ariakit/react-components/collection/collection-renderer";
import { ComboboxRenderer } from "@ariakit/react-components/combobox/combobox-renderer";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Progress } from "@ariakit/ui/components/progress.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import { popover } from "@ariakit/ui/styles/popover";
import { useEffect, useRef, useState } from "react";

const messages = Array.from({ length: 500 }, (_, index) => ({
  id: `message-${index + 1}`,
  label: `Message ${index + 1}`,
}));

const files = Array.from({ length: 100 }, (_, index) => ({
  id: `file-${index + 1}`,
  label: `File ${index + 1}`,
}));

const tags = ["Bug", "Docs", "Form", "Menu", "Tabs", "Test"].map((label) => ({
  id: `tag-${label.toLowerCase()}`,
  label,
}));

const firstTags = tags.slice(0, 2);
const tagIndices = tags.map((_, index) => index);

const sizes = ["XS", "S", "M", "L", "XL", "XXL"].map((value) => ({
  id: `size-${value.toLowerCase()}`,
  value,
}));

const firstSizes = sizes.slice(0, 2);
const sizeIndices = sizes.map((_, index) => index);

/** A panel above the list, in the same scroll element, opens and closes. */
function Inbox() {
  const [open, setOpen] = useState(true);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // TODO: Remove after https://github.com/ariakit/ariakit/issues/9063 is fixed.
  // The renderer reads its position again when the scroll element scrolls.
  useEffect(() => {
    scrollerRef.current?.dispatchEvent(new Event("scroll"));
  }, [
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the list moves when this changes
    open,
  ]);

  return (
    <section className="grid content-start gap-2">
      <ak.DisclosureProvider open={open} setOpen={setOpen}>
        <ak.Disclosure {...button.jsx({ $border: true })}>
          Filters
        </ak.Disclosure>
        {/* Browsers with scroll anchoring would scroll the box when the panel
        opens above the messages in view. */}
        <Frame
          ref={scrollerRef}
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
  const scrollerRef = useRef<HTMLDivElement>(null);

  // TODO: Remove after https://github.com/ariakit/ariakit/issues/9063 is fixed.
  // The renderer reads its position again when the scroll element scrolls.
  useEffect(() => {
    scrollerRef.current?.dispatchEvent(new Event("scroll"));
  }, [
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the list moves when this changes
    uploading,
  ]);

  return (
    <section className="grid content-start gap-2">
      <Button $border onClick={() => setUploading(false)}>
        Finish upload
      </Button>
      <Frame
        ref={scrollerRef}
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
        // TODO: Remove after https://github.com/ariakit/ariakit/issues/9063 is
        // fixed. This keeps every tag of this short list rendered.
        persistentIndices={tagIndices}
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
              // TODO: Remove after
              // https://github.com/ariakit/ariakit/issues/9063 is fixed. This
              // keeps every size of this short list rendered.
              persistentIndices={sizeIndices}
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
      <div className="flex gap-8">
        <Inbox />
        <Upload />
      </div>
      <Tags />
      <Sizes />
    </main>
  );
}
