import { Tag } from "@ariakit/solid-components/tag/tag";
import { TagControl } from "@ariakit/solid-components/tag/tag-control";
import { TagInput } from "@ariakit/solid-components/tag/tag-input";
import { TagLabel } from "@ariakit/solid-components/tag/tag-label";
import { TagList } from "@ariakit/solid-components/tag/tag-list";
import { TagProvider } from "@ariakit/solid-components/tag/tag-provider";
import { TagRemove } from "@ariakit/solid-components/tag/tag-remove";
import { createTagStore } from "@ariakit/solid-components/tag/tag-store";
import { TagValue } from "@ariakit/solid-components/tag/tag-value";
import { TagValues } from "@ariakit/solid-components/tag/tag-values";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { option } from "@ariakit/ui/styles/option";
import { createUniqueId, createSignal, For, Show } from "solid-js";
import { styles } from "../styles.solid.ts";

interface TagFieldProps {
  label: string;
  delimiter: string | RegExp | (string | RegExp)[];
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
      if (next.length > values().length) {
        store.setValue("");
      }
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

function Topics() {
  const personal = createTagStore({ defaultValues: ["News"] });
  const work = createTagStore({
    defaultValues: ["Design"],
    defaultValue: "work",
  });
  const [editingWork, setEditingWork] = createSignal(false);
  const [showRemove, setShowRemove] = createSignal(true);
  const [typed, setTyped] = createSignal("");
  const [pasted, setPasted] = createSignal("");

  return (
    <TagProvider
      store={editingWork() ? work : personal}
      orientation="horizontal"
    >
      <TagLabel>Topics</TagLabel>
      <TagControl {...styles(input)}>
        <TagList style={{ display: "contents" }}>
          <TagValues>
            {(values) => (
              <For each={values} keyed={false}>
                {(value) => (
                  <Tag
                    {...styles(option)}
                    value={value()}
                    removeOnKeyPress={false}
                  >
                    <span>{value()}</span>
                    <Show when={showRemove()}>
                      <TagRemove
                        onClick={(event) => {
                          if (value() === "News") {
                            event.preventDefault();
                          }
                        }}
                      >
                        Remove
                      </TagRemove>
                    </Show>
                  </Tag>
                )}
              </For>
            )}
          </TagValues>
        </TagList>
        <TagInput
          removeOnBackspace={false}
          addValueOnChange={(event) => {
            setTyped(event.values.join(" / "));
            return false;
          }}
          addValueOnPaste={(event) => {
            setPasted(event.values.join(" / "));
            return false;
          }}
        />
      </TagControl>
      <output aria-label="Typed">{typed()}</output>
      <output aria-label="Pasted">{pasted()}</output>
      <label>
        <input
          type="checkbox"
          checked={showRemove()}
          onChange={(event) => setShowRemove(event.currentTarget.checked)}
        />
        Show removal controls
      </label>
      <button
        type="button"
        {...styles(button)}
        onClick={() => setEditingWork(!editingWork())}
      >
        Switch topics
      </button>
    </TagProvider>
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
      <TagField label="Space first" delimiter={[/\s/, ","]} />
      <TagField label="Letters" delimiter={/x*/} />
      <Topics />
    </div>
  );
}
