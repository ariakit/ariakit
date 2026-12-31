import { input } from "@ariakit/ui/styles/input";
import { optionLabel, optionSlot, option } from "@ariakit/ui/styles/option";
import { createSignal, For } from "solid-js";
import { styles } from "../styles.solid.ts";
import * as Ariakit from "./ariakit-experimental.solid.ts";

export default function Example() {
  const [values, setValues] = createSignal(["JavaScript", "React"]);
  return (
    <div class="wrapper">
      <Ariakit.TagProvider values={values()} setValues={setValues}>
        <Ariakit.TagLabel>Tags</Ariakit.TagLabel>
        <Ariakit.TagControl {...styles(input)}>
          <Ariakit.TagList style={{ display: "contents" }}>
            <For each={values()}>
              {(value) => (
                <Ariakit.Tag
                  value={value}
                  {...styles(option, { $lightnessOffset: true })}
                >
                  <span {...styles(optionLabel)}>{value}</span>
                  <span {...styles(optionSlot)}>
                    <Ariakit.TagRemove />
                  </span>
                </Ariakit.Tag>
              )}
            </For>
          </Ariakit.TagList>
          <Ariakit.TagInput />
        </Ariakit.TagControl>
      </Ariakit.TagProvider>
    </div>
  );
}
