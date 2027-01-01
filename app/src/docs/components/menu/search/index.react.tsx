import {
  ComboboxItem,
  ComboboxList,
  ComboboxProvider,
  Menu,
  MenuButton,
  MenuButtonArrow,
  MenuProvider,
} from "@ariakit/react";
import { ComboboxInput } from "@ariakit/ui/components/combobox.ariakit.react";
import { buttonSlot } from "@ariakit/ui/styles/button";
import {
  comboboxEmpty,
  comboboxItem,
  comboboxList,
} from "@ariakit/ui/styles/combobox";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { useState } from "react";

const blocks = ["Code", "Heading", "Image", "List", "Quote", "Table", "Video"];

export default function Example() {
  const [inputValue, setInputValue] = useState("");
  const matches = blocks.filter((block) =>
    block.toLowerCase().includes(inputValue.toLowerCase()),
  );
  return (
    <ComboboxProvider
      resetValueOnHide
      inputValue={inputValue}
      setInputValue={setInputValue}
    >
      <MenuProvider>
        <MenuButton {...popoverDisclosure.jsx({ $lightnessPush: true })}>
          Add block
          <MenuButtonArrow {...buttonSlot.jsx()} />
        </MenuButton>
        <Menu
          portal
          gutter={8}
          {...popover.jsx({
            $rounded: "lg",
            $innerRounded: true,
            $p: 1,
            className: "flex w-56 flex-col gap-1",
          })}
        >
          <ComboboxInput
            autoSelect
            aria-label="Search blocks"
            placeholder="Search…"
          />
          <ComboboxList aria-label="Blocks" {...comboboxList.jsx()}>
            {matches.map((block) => (
              <ComboboxItem
                key={block}
                value={block}
                focusOnHover
                setValueOnClick={false}
                {...comboboxItem.jsx()}
              />
            ))}
          </ComboboxList>
          <p
            role="status"
            {...comboboxEmpty.jsx({ className: "empty:sr-only" })}
          >
            {matches.length ? "" : "No blocks found"}
          </p>
        </Menu>
      </MenuProvider>
    </ComboboxProvider>
  );
}
