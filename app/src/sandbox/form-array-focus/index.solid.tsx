import * as ak from "@ariakit/solid";
import { For, Repeat, Show, createSignal } from "solid-js";

// Array-field names are user-controlled (they come from `defaultValues` /
// `names`), so they can be prefixes of sibling arrays (`tags` vs `tags2`) or
// contain regex metacharacters (`c++`). FormPush/FormRemove must still match
// the exact array and focus the right field. See
// https://github.com/ariakit/ariakit/issues/6219
export default function Example() {
  const form = ak.createFormStore({
    defaultValues: {
      tags: ["React", "Vue"],
      tags2: ["Solid"],
      emails: [] as string[],
      "c++": ["11", "14"],
    },
  });

  const tags = ak.useStoreState(form, (state) => state.values.tags);
  const tags2 = ak.useStoreState(form, (state) => state.values.tags2);
  const emails = ak.useStoreState(form, (state) => state.values.emails);
  const versions = ak.useStoreState(form, (state) => state.values["c++"]);

  const [focused, setFocused] = createSignal("none");

  return (
    <ak.Form store={form}>
      {/* Mirrors the focused field so the wrong-focus bug is visible in the
          preview; the tests assert on the active element directly. */}
      <output>Focused field: {focused()}</output>

      <fieldset>
        <legend>Tags</legend>
        <For each={tags()} keyed={false}>
          {(tag, index) => {
            const name = `tags.${index}`;

            return (
              <Show when={tag() != null}>
                <div>
                  <ak.FormInput
                    name={name}
                    aria-label={name}
                    onFocus={() => setFocused(name)}
                  />
                  <ak.FormRemove name="tags" index={index}>
                    Remove {name}
                  </ak.FormRemove>
                </div>
              </Show>
            );
          }}
        </For>
        <ak.FormPush name="tags" value="">
          Add tag
        </ak.FormPush>
      </fieldset>

      <fieldset>
        <legend>Related tags</legend>
        <Repeat count={tags2().length}>
          {(index) => {
            const name = `tags2.${index}`;

            return (
              <ak.FormInput
                name={name}
                aria-label={name}
                onFocus={() => setFocused(name)}
              />
            );
          }}
        </Repeat>
      </fieldset>

      <fieldset>
        <legend>Emails</legend>
        <Repeat count={emails().length}>
          {(index) => {
            const name = `emails.${index}`;

            return (
              <ak.FormInput
                name={name}
                aria-label={name}
                onFocus={() => setFocused(name)}
              />
            );
          }}
        </Repeat>
        <ak.FormPush name="emails" value="">
          Add email
        </ak.FormPush>
      </fieldset>

      <fieldset>
        <legend>C++ versions</legend>
        <For each={versions()} keyed={false}>
          {(version, index) => {
            const name = `c++.${index}`;

            return (
              <Show when={version() != null}>
                <div>
                  <ak.FormInput
                    name={name}
                    aria-label={name}
                    onFocus={() => setFocused(name)}
                  />
                  <ak.FormRemove name="c++" index={index}>
                    Remove {name}
                  </ak.FormRemove>
                </div>
              </Show>
            );
          }}
        </For>
        <ak.FormPush name="c++" value="">
          Add version
        </ak.FormPush>
      </fieldset>
    </ak.Form>
  );
}
