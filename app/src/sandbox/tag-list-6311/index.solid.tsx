import { Tag } from "@ariakit/solid-components/tag/tag";
import { TagControl } from "@ariakit/solid-components/tag/tag-control";
import { TagInput } from "@ariakit/solid-components/tag/tag-input";
import { TagLabel } from "@ariakit/solid-components/tag/tag-label";
import { TagList } from "@ariakit/solid-components/tag/tag-list";
import { TagProvider } from "@ariakit/solid-components/tag/tag-provider";
import { TagRemove } from "@ariakit/solid-components/tag/tag-remove";
import { createSignal, For } from "solid-js";

// Reproduces https://github.com/ariakit/ariakit/issues/6311
export default function Example() {
  const [values, setValues] = createSignal(["JavaScript", "React"]);
  return (
    <TagProvider values={values()} setValues={setValues}>
      <TagLabel>Tags</TagLabel>
      <TagControl>
        <TagList style={{ display: "contents" }}>
          {/* Layout-neutral wrapper (e.g. rendered by a sortable/grouping
              integration): display: contents keeps the tag list layout intact,
              and tabindex makes it match the focusable selector. Because the
              wrapper generates no box, isFocusable still rejects it — the exact
              selector/focusability mismatch that froze getClosestFocusable.
              Chrome still exposes the wrapper between the listbox and its
              options, so this markup is deliberately not a valid listbox. It
              reproduces the reported integration, not a recommended
              structure. */}
          <div tabindex={-1} style={{ display: "contents" }}>
            <span>Frontend:</span>
            <For each={values()}>
              {(value) => (
                <Tag value={value}>
                  {value}
                  <TagRemove />
                </Tag>
              )}
            </For>
          </div>
        </TagList>
        <TagInput aria-label="New tag" />
      </TagControl>
      <output>Tags: {values().length ? values().join(", ") : "none"}</output>
    </TagProvider>
  );
}
