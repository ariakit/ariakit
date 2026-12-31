import { Tag } from "@ariakit/solid-components/tag/tag";
import { TagControl } from "@ariakit/solid-components/tag/tag-control";
import { TagInput } from "@ariakit/solid-components/tag/tag-input";
import { TagLabel } from "@ariakit/solid-components/tag/tag-label";
import { TagList } from "@ariakit/solid-components/tag/tag-list";
import { TagProvider } from "@ariakit/solid-components/tag/tag-provider";
import { TagRemove } from "@ariakit/solid-components/tag/tag-remove";
import { createSignal, For } from "solid-js";

// Reproduces https://github.com/ariakit/ariakit/issues/6330
export default function Example() {
  const [values, setValues] = createSignal(["React", "Vue"]);

  return (
    <TagProvider values={values()} setValues={setValues}>
      <TagLabel>Active filters</TagLabel>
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
        <TagInput aria-label="Add filter" />
      </TagControl>
      <p>
        <TagRemove value="React">Remove React filter</TagRemove>
      </p>
      <p>
        <TagRemove value="Vue" aria-label="Remove Vue filter">
          <span aria-hidden="true">x</span>
        </TagRemove>
      </p>
      <p>
        <TagRemove value="Angular" aria-label="Remove Angular filter" />
      </p>
      <p>
        <TagRemove
          value="Svelte"
          render={(props) => <button {...props}>Remove Svelte filter</button>}
        />
      </p>
      <p>
        <span id="solid-label">Remove Solid filter</span>
        <TagRemove value="Solid" aria-labelledby="solid-label">
          <span aria-hidden="true">x</span>
        </TagRemove>
      </p>
    </TagProvider>
  );
}
