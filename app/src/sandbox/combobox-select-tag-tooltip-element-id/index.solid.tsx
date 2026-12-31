import * as Ariakit from "@ariakit/solid";
import { TagControl } from "@ariakit/solid-components/tag/tag-control";
import { TagInput } from "@ariakit/solid-components/tag/tag-input";
import { TagLabel } from "@ariakit/solid-components/tag/tag-label";
import { TagList } from "@ariakit/solid-components/tag/tag-list";
import { TagProvider } from "@ariakit/solid-components/tag/tag-provider";
import { onSettled, createSignal } from "solid-js";

function DynamicCombobox() {
  const [id, setId] = createSignal("combobox-before");

  return (
    <>
      <button type="button" onClick={() => setId("combobox-after")}>
        Change combobox id
      </button>
      <Ariakit.Combobox id={id()} />
    </>
  );
}

function ComboboxExample() {
  return (
    <section aria-label="Combobox">
      <Ariakit.ComboboxProvider defaultValue="Apple">
        <Ariakit.ComboboxLabel>Combobox label</Ariakit.ComboboxLabel>
        <DynamicCombobox />
        <Ariakit.ComboboxCancel />
      </Ariakit.ComboboxProvider>
    </section>
  );
}

function DynamicSelectLabel() {
  const [id, setId] = createSignal("select-label-before");

  return (
    <>
      <button type="button" onClick={() => setId("select-label-after")}>
        Change select label id
      </button>
      <Ariakit.SelectLabel id={id()}>Select label</Ariakit.SelectLabel>
    </>
  );
}

function SelectExample() {
  return (
    <section aria-label="Select">
      <Ariakit.SelectProvider defaultValue="Apple">
        <DynamicSelectLabel />
        <Ariakit.Select>Apple</Ariakit.Select>
        <Ariakit.SelectList alwaysVisible>
          <Ariakit.SelectItem value="Apple" />
        </Ariakit.SelectList>
      </Ariakit.SelectProvider>
    </section>
  );
}

function DynamicTagLabel() {
  const [id, setId] = createSignal("tag-label-before");

  return (
    <>
      <button type="button" onClick={() => setId("tag-label-after")}>
        Change tag label id
      </button>
      <TagLabel id={id()}>Tag label</TagLabel>
    </>
  );
}

function DynamicTagInput() {
  const [id, setId] = createSignal("tag-input-before");

  return (
    <>
      <button type="button" onClick={() => setId("tag-input-after")}>
        Change tag input id
      </button>
      <TagInput id={id()} />
    </>
  );
}

function TagExample() {
  return (
    <section aria-label="Tag">
      <TagProvider>
        <DynamicTagLabel />
        <TagControl>
          <TagList style={{ display: "contents" }} />
          <DynamicTagInput />
        </TagControl>
      </TagProvider>
    </section>
  );
}

function DynamicTooltip() {
  const [id, setId] = createSignal("tooltip-before");

  return (
    <>
      <button type="button" onClick={() => setId("tooltip-after")}>
        Change tooltip id
      </button>
      <Ariakit.Tooltip id={id()} portal={false}>
        Tooltip label
      </Ariakit.Tooltip>
    </>
  );
}

function TooltipExample() {
  const [type, setType] = createSignal<"description" | "label">("description");

  // Switch after initialization so this covers the legacy label behavior
  // without triggering its creation-time deprecation warning.
  onSettled(() => {
    setType("label");
  });

  return (
    <section aria-label="Tooltip">
      <Ariakit.TooltipProvider open type={type()}>
        <Ariakit.TooltipAnchor<"button">
          render={(props) => <button {...props} type="button" />}
        >
          Tooltip anchor
        </Ariakit.TooltipAnchor>
        <DynamicTooltip />
      </Ariakit.TooltipProvider>
    </section>
  );
}

export default function Example() {
  return (
    <>
      <ComboboxExample />
      <SelectExample />
      <TagExample />
      <TooltipExample />
    </>
  );
}
