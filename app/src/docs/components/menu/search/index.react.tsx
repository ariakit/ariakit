import {
  ComboboxItem,
  ComboboxList,
  ComboboxProvider,
  Menu,
  MenuButton,
  MenuButtonArrow,
  MenuProvider,
  VisuallyHidden,
} from "@ariakit/react";
import { ComboboxInput } from "@ariakit/ui/components/combobox.ariakit.react";
import { buttonSlot } from "@ariakit/ui/styles/button";
import {
  comboboxEmpty,
  comboboxItem,
  comboboxList,
} from "@ariakit/ui/styles/combobox";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { IconZoomCancel } from "@tabler/icons-react";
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
          shift="content"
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
          {!matches.length && (
            <div
              aria-hidden
              {...comboboxEmpty.jsx({
                className: "flex-col items-center gap-1 px-4 py-6 text-center",
              })}
            >
              <IconZoomCancel className="ak-ink-60 mb-1 size-6" />
              <p className="font-medium">No blocks found</p>
              <p className="ak-ink-70 text-sm">Try another name.</p>
            </div>
          )}
        </Menu>
        <VisuallyHidden role="status">
          {matches.length ? "" : "No blocks found"}
        </VisuallyHidden>
      </MenuProvider>
    </ComboboxProvider>
  );
}
