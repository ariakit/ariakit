import { Tag } from "@ariakit/solid-components/tag/tag";
import { TagControl } from "@ariakit/solid-components/tag/tag-control";
import { TagInput } from "@ariakit/solid-components/tag/tag-input";
import { TagLabel } from "@ariakit/solid-components/tag/tag-label";
import { TagList } from "@ariakit/solid-components/tag/tag-list";
import { TagProvider } from "@ariakit/solid-components/tag/tag-provider";
import { TagRemove } from "@ariakit/solid-components/tag/tag-remove";
import { createSignal, For } from "solid-js";

export default function Example() {
  const [values, setValues] = createSignal<string[]>([]);

  return (
    <TagProvider values={values()} setValues={setValues}>
      <TagLabel>Tags</TagLabel>
      <TagControl>
        <TagList style={{ display: "contents" }}>
          <For each={values()}>
            {(value) => (
              <Tag value={value}>
                {value}
                <TagRemove />
              </Tag>
            )}
          </For>
        </TagList>
        <TagInput aria-label="New tag" />
      </TagControl>
    </TagProvider>
  );
}
