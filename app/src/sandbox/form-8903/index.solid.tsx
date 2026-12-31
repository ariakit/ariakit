import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { For, Show, createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

interface PendingRemoval {
  index: number;
  tag: string;
}

export default function Example() {
  const form = ak.createFormStore({ defaultValues: { tags: ["A", "B"] } });
  const tags = ak.useStoreState(form, (state) => state.values.tags);
  const [pendingRemoval, setPendingRemoval] = createSignal<PendingRemoval>();

  const confirmRemoval = ({ index }: PendingRemoval) => {
    form.removeValue(form.names.tags, index);
    setPendingRemoval(undefined);
  };

  return (
    <ak.Form store={form} aria-label="Edit tags" class="grid gap-4">
      <ul class="grid gap-2">
        <For each={tags()} keyed={false}>
          {(tag, index) => (
            <Show when={tag() != null}>
              <li class="flex items-center gap-2">
                {tag()}
                <ak.Button
                  {...styles(button, { $lightnessPush: true })}
                  onClick={() => setPendingRemoval({ index, tag: tag() })}
                >
                  Remove {tag()}
                </ak.Button>
              </li>
            </Show>
          )}
        </For>
      </ul>
      <div class="flex gap-2">
        <ak.Button
          {...styles(button, { $lightnessPush: true })}
          onClick={() => form.pushValue(form.names.tags, "C")}
        >
          Add C
        </ak.Button>
        <ak.FormReset {...styles(button, { $lightnessPush: true })}>
          Reset form
        </ak.FormReset>
        <Show when={pendingRemoval()}>
          {(removal) => (
            <ak.Button
              {...styles(button, { $lightnessPush: true })}
              onClick={() => confirmRemoval(removal())}
            >
              Confirm removal
            </ak.Button>
          )}
        </Show>
      </div>
      <p>Tags: {JSON.stringify(tags())}</p>
    </ak.Form>
  );
}
