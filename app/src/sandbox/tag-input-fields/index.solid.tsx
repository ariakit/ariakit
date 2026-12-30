import { Tag } from "@ariakit/solid-components/tag/tag";
import { TagControl } from "@ariakit/solid-components/tag/tag-control";
import { TagInput } from "@ariakit/solid-components/tag/tag-input";
import { TagLabel } from "@ariakit/solid-components/tag/tag-label";
import { TagList } from "@ariakit/solid-components/tag/tag-list";
import { TagProvider } from "@ariakit/solid-components/tag/tag-provider";
import { createTagStore } from "@ariakit/solid-components/tag/tag-store";
import { TagValue } from "@ariakit/solid-components/tag/tag-value";
import { createUniqueId, createSignal, For } from "solid-js";

interface TagFieldProps {
  label: string;
  delimiter: string;
}

function TagField({ label, delimiter }: TagFieldProps) {
  const [values, setValues] = createSignal<string[]>([]);
  const statusId = createUniqueId();

  return (
    <TagProvider id="tags" values={values()} setValues={setValues}>
      <TagLabel>{label}</TagLabel>
      <TagControl>
        <TagList aria-describedby={statusId} style={{ display: "contents" }}>
          <For each={values()}>
            {(value) => <Tag value={value}>{value}</Tag>}
          </For>
        </TagList>
        <TagInput delimiter={delimiter} aria-label={label} />
      </TagControl>
      <output id={statusId}>
        {label} values: {values().length ? values().join(", ") : "none"}
      </output>
    </TagProvider>
  );
}

function ControlledTags() {
  const [values, setValues] = createSignal<string[]>([]);
  const [updateDraft, setUpdateDraft] = createSignal(true);
  const store = createTagStore({
    get values() {
      return values();
    },
    setValues(next) {
      if (next.length > values().length) store.setValue("");
      setValues(next);
    },
  });

  return (
    <>
      <TagControl store={store}>
        <TagInput
          aria-label="Controlled tags"
          setValueOnChange={updateDraft()}
        />
      </TagControl>
      <output>Controlled tags: {values().join(", ") || "none"}</output>
      <label>
        <input
          type="checkbox"
          checked={updateDraft()}
          onChange={(event) => setUpdateDraft(event.target.checked)}
        />
        Update draft while typing
      </label>
    </>
  );
}

export default function Example() {
  const first = createTagStore({ id: "draft" });
  const second = createTagStore({ id: "draft", defaultValues: ["one", "two"] });
  const [editingSecond, setEditingSecond] = createSignal(false);

  return (
    <div style={{ display: "grid", gap: "16px", padding: "16px" }}>
      <TagField label="Dot tags" delimiter="." />
      <TagField label="Plus tags" delimiter="+" />
      <TagField label="Pipe tags" delimiter="|" />
      <button type="button" onClick={() => setEditingSecond(!editingSecond())}>
        Switch draft
      </button>
      <TagControl store={editingSecond() ? second : first}>
        <TagInput aria-label="Draft tags" />
      </TagControl>
      <output>
        First draft: <TagValue store={first} />
      </output>
      <ControlledTags />
    </div>
  );
}
