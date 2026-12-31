import * as ak from "@ariakit/solid";
import { CollectionRenderer } from "@ariakit/solid-components/collection/collection-renderer";
import { ComboboxRenderer } from "@ariakit/solid-components/combobox/combobox-renderer";
import { button } from "@ariakit/ui/styles/button";
import { frame } from "@ariakit/ui/styles/frame";
import { option } from "@ariakit/ui/styles/option";
import { popover } from "@ariakit/ui/styles/popover";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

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
    <section class="grid content-start gap-2">
      <ak.DisclosureProvider defaultOpen>
        <ak.Disclosure {...styles(button, { $border: true })}>
          Filters
        </ak.Disclosure>
        {/* Browsers with scroll anchoring would scroll the box when the panel
        opens above the messages in view. */}
        <div
          {...styles(frame, {
            $border: true,
            class: "h-80 w-72 overflow-y-auto [overflow-anchor:none]",
          })}
          role="region"
          aria-label="Inbox"
          tabindex={0}
        >
          <ak.DisclosureContent class="h-48">
            <label class="block">
              <input type="checkbox" /> Unread
            </label>
            <label class="block">
              <input type="checkbox" /> With attachments
            </label>
          </ak.DisclosureContent>
          <CollectionRenderer items={messages} itemSize={32} role="list">
            {(item) => (
              <div
                id={item.id}
                ref={item.ref}
                style={item.style}
                role="listitem"
                class="w-full"
              >
                {item.label}
              </div>
            )}
          </CollectionRenderer>
        </div>
      </ak.DisclosureProvider>
    </section>
  );
}

/**
 * Only 12 pixels of the next file come into view when the progress bar goes
 * away. This is less than the padding of the box.
 */
function Upload() {
  const [uploading, setUploading] = createSignal(true);

  return (
    <section class="grid content-start gap-2">
      <ak.Button
        {...styles(button, { $border: true })}
        onClick={() => setUploading(false)}
      >
        Finish upload
      </ak.Button>
      <div
        {...styles(frame, {
          $border: true,
          $p: 4,
          class: "box-content h-71 w-60 overflow-y-auto",
        })}
        role="region"
        aria-label="Files"
        tabindex={0}
      >
        {uploading() && (
          <progress aria-label="Upload" class="block h-4 w-full" />
        )}
        <CollectionRenderer items={files} overscan={0} role="list">
          {(item) => (
            <div
              id={item.id}
              ref={item.ref}
              style={item.style}
              role="listitem"
              class="h-8 w-full"
            >
              {item.label}
            </div>
          )}
        </CollectionRenderer>
      </div>
    </section>
  );
}

/**
 * The photo fills the box at first, so the comments start exactly where the
 * view ends.
 */
function Photo() {
  const [height, setHeight] = createSignal(160);

  return (
    <section class="grid content-start gap-2">
      <label class="grid">
        Photo height
        <input
          type="range"
          max={160}
          value={height()}
          onInput={(event) => setHeight(event.currentTarget.valueAsNumber)}
        />
      </label>
      <div
        {...styles(frame, {
          $border: 16,
          $borderType: "border",
          class: "box-content h-40 w-60 overflow-y-auto [overflow-anchor:none]",
        })}
        role="region"
        aria-label="Photo"
        tabindex={0}
      >
        <div
          {...styles(frame, {
            $layer: "brand",
            style: { height: `${height()}px` },
          })}
          role="img"
          aria-label="Beach"
        />
        <CollectionRenderer
          items={comments}
          itemSize={32}
          overscan={0}
          role="list"
        >
          {(item) => (
            <div
              id={item.id}
              ref={item.ref}
              style={item.style}
              role="listitem"
              class="w-full"
            >
              {item.label}
            </div>
          )}
        </CollectionRenderer>
      </div>
    </section>
  );
}

/**
 * The first two places are in view at first. The next one is rendered too,
 * because of the default overscan.
 */
function Places() {
  const [height, setHeight] = createSignal(104);
  const [allRendered, setAllRendered] = createSignal(false);

  return (
    <section class="grid content-start gap-2">
      <ak.Button
        {...styles(button, { $border: true })}
        onClick={() => setAllRendered(true)}
      >
        Prepare to print
      </ak.Button>
      <label class="grid">
        Map height
        <input
          type="range"
          min={8}
          max={104}
          step={16}
          value={height()}
          onInput={(event) => setHeight(event.currentTarget.valueAsNumber)}
        />
      </label>
      <div
        {...styles(frame, {
          $border: true,
          class: "box-content h-40 w-40 overflow-y-auto [overflow-anchor:none]",
        })}
        role="region"
        aria-label="Map"
        tabindex={0}
      >
        <div
          {...styles(frame, {
            $layer: "brand",
            style: { height: `${height()}px` },
          })}
          role="img"
          aria-label="Lisbon"
        />
        <CollectionRenderer
          items={places}
          itemSize={32}
          overscan={allRendered() ? Infinity : undefined}
          role="list"
        >
          {(item) => (
            <div
              id={item.id}
              ref={item.ref}
              style={item.style}
              role="listitem"
              class="w-full"
            >
              {item.label}
            </div>
          )}
        </CollectionRenderer>
      </div>
    </section>
  );
}

/** The app turns off the render on scroll while the log isn't live. */
function Log() {
  const [live, setLive] = createSignal(false);
  const [noticeVisible, setNoticeVisible] = createSignal(true);

  return (
    <section class="grid content-start gap-2">
      <label>
        <input
          type="checkbox"
          checked={live()}
          onChange={(event) => setLive(event.currentTarget.checked)}
        />{" "}
        Live
      </label>
      <ak.Button
        {...styles(button, { $border: true })}
        onClick={() => setNoticeVisible(false)}
      >
        Hide notice
      </ak.Button>
      <div
        {...styles(frame, {
          $border: true,
          class: "box-content h-40 w-40 overflow-y-auto [overflow-anchor:none]",
        })}
        role="region"
        aria-label="Log"
        tabindex={0}
      >
        {noticeVisible() && <p class="h-18">Logs are kept for a week.</p>}
        <CollectionRenderer
          items={entries}
          itemSize={32}
          renderOnScroll={live()}
          role="list"
        >
          {(item) => (
            <div
              id={item.id}
              ref={item.ref}
              style={item.style}
              role="listitem"
              class="w-full"
            >
              {item.label}
            </div>
          )}
        </CollectionRenderer>
      </div>
    </section>
  );
}

/** The right edge of the list stays in place when it gets wider. */
function Tags() {
  const [expanded, setExpanded] = createSignal(false);

  return (
    <section class="grid gap-2" dir="rtl">
      <ak.Button
        {...styles(button, { $border: true })}
        onClick={() => setExpanded(true)}
      >
        Show all 6 tags
      </ak.Button>
      <CollectionRenderer
        items={expanded() ? tags : firstTags}
        orientation="horizontal"
        gap={8}
        role="list"
        aria-label="Tags"
        class="h-8"
      >
        {(item) => (
          <div id={item.id} ref={item.ref} style={item.style} role="listitem">
            {item.label}
          </div>
        )}
      </CollectionRenderer>
    </section>
  );
}

/** The popup moves when its list gets wider. */
function Sizes() {
  const [expanded, setExpanded] = createSignal(false);

  return (
    <section dir="rtl">
      <ak.ComboboxProvider defaultSelectedValue="XS" orientation="horizontal">
        <ak.ComboboxSelectLabel>Size</ak.ComboboxSelectLabel>
        <ak.ComboboxSelect {...styles(button, { $border: true })} />
        <ak.ComboboxPopover gutter={8} {...styles(popover)}>
          <ak.Button
            {...styles(button, { $border: true })}
            onClick={() => setExpanded(true)}
          >
            Show all 6 sizes
          </ak.Button>
          <ak.ComboboxList>
            <ComboboxRenderer
              items={expanded() ? sizes : firstSizes}
              orientation="horizontal"
              itemSize={48}
              class="h-10"
            >
              {(item) => (
                <ak.ComboboxItem
                  {...item}
                  {...styles(option)}
                  style={item.style}
                  value={item.value}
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
    <main class="grid w-full gap-8 p-4">
      <div class="flex gap-4">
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
